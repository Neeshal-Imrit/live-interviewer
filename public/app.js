import { QUESTIONS } from './questions.js';
import { Camera } from './camera.js';
import { Recorder } from './recorder.js';
import { averageScores, requestReview } from './review.js';
import { MINUTE, Session, formatTime, shuffle } from './session.js';

const $ = (id) => document.getElementById(id);
const screens = ['setup', 'interview', 'review'];
let session = null;
let timer = null;
const recorder = new Recorder();

function show(name) {
  for (const id of screens) $(id).hidden = id !== name;
  // One camera panel moves between screens, so the video keeps playing.
  const slot = $(`${name}-camera`);
  if (slot) {
    slot.append($('camera'));
    if (camera.stream) $('video').play().catch(() => {});
  }
  window.scrollTo(0, 0);
}

/* Camera */
const camera = new Camera(({ on, stream, error }) => {
  $('video').srcObject = stream;
  $('video').hidden = !on;
  $('camera-off').hidden = on;
  $('camera-toggle').checked = on;
  $('camera-error').textContent = error;
});
$('camera-toggle').addEventListener('change', (event) => {
  $('camera-error').textContent = '';
  if (event.target.checked) camera.turnOn();
  else camera.turnOff();
});

/* Setup */
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function settings() {
  const form = new FormData($('setup-form'));
  return { count: Number(form.get('count')), prep: Number(form.get('prep')), answer: Number(form.get('answer')) };
}

function showSettings() {
  const { count, prep, answer } = settings();
  $('count-value').textContent = count;
  $('answer-value').textContent = plural(answer, 'minute');
  $('answer').setAttribute('aria-valuetext', plural(answer, 'minute'));
  $('total-time').textContent = `Takes up to ${plural(count * (prep + answer), 'minute')}, less if you finish early.`;
}
$('setup-form').addEventListener('input', showSettings);

// Feedback needs an API key on the server. Checked again when the student returns to the page.
async function checkFeedback() {
  const ready = await fetch('/api/status').then((r) => r.json()).then((s) => s.feedback).catch(() => false);
  const box = $('feedback');
  if (ready === !box.disabled && $('feedback-hint').textContent) return;
  box.disabled = !ready;
  box.checked = ready;
  $('feedback-hint').textContent = ready
    ? 'Your voice is recorded and sent to Google Gemini. This app does not keep it.'
    : 'Off until a Gemini API key is added. The README explains how.';
}
window.addEventListener('focus', checkFeedback);
$('feedback').addEventListener('change', () => { $('mic-error').textContent = ''; });

$('setup-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const feedback = $('feedback').checked;
  $('mic-error').textContent = '';
  if (feedback) {
    $('start').disabled = true; // Wait for the browser's microphone question.
    try {
      await recorder.open();
    } catch (err) {
      $('mic-error').textContent = err.message;
      return;
    } finally {
      $('start').disabled = false;
    }
  }
  const { count, prep, answer } = settings();
  session = new Session({
    questions: shuffle(QUESTIONS).slice(0, count),
    prepMs: prep * MINUTE,
    answerMs: answer * MINUTE,
    now: Date.now(),
  });
  session.feedback = feedback;
  show('interview');
  showPhase();
  timer = setInterval(update, 250);
});

/* Interview */
function showPhase() {
  recorder.stop();
  if (session.phase === 'done') return showReview();
  const number = session.rounds.length;
  const total = session.questions.length;
  const left = session.questionsLeft;
  const leftText = left === 0 ? 'Last question' : `${plural(left, 'question')} left after this one`;
  const preparing = session.phase === 'prep';
  $('interview').dataset.phase = session.phase;
  $('progress').textContent = `Question ${number} of ${total}`;
  $('left').textContent = leftText;
  $('phase').textContent = preparing ? 'Prepare your answer' : `Answer out loud${session.feedback ? ' (recording)' : ''}`;
  $('question').textContent = session.round.question;
  $('advance').textContent = preparing ? 'Start answering now' : 'Finish answer';
  $('announce').textContent = preparing
    ? `Question ${number} of ${total}. ${leftText}. ${session.round.question} Prepare your answer.`
    : 'Preparation is over. Answer out loud now.';
  if (preparing) {
    $('notes-label').textContent = `Notes for question ${number}`;
    $('notes').value = '';
  } else if (session.feedback) {
    recordAnswer(session, session.round);
  }
  showTime();
}

// Each answer is reviewed as soon as it ends, one at a time, so results are ready sooner.
let reviews = Promise.resolve();

async function recordAnswer(owner, round) {
  round.review = { status: 'waiting' };
  round.recording = await recorder.start();
  queueReview(owner, round);
}

function queueReview(owner, round) {
  round.review = { status: 'waiting' };
  showRound(owner, round);
  reviews = reviews.then(async () => {
    round.review = await requestReview(round);
    showRound(owner, round);
  });
}

function showTime() {
  const now = Date.now();
  const left = Math.max(0, session.phaseEndsAt - now);
  $('phase-time').textContent = formatTime(left);
  $('phase-bar').style.transform = `scaleX(${left / (session.phaseEndsAt - session.phaseStartedAt)})`;
}

function update() {
  if (session.tick(Date.now())) showPhase();
  else showTime();
}

$('notes').addEventListener('input', () => { session.round.notes = $('notes').value; });
$('advance').addEventListener('click', () => {
  session.advance(Date.now());
  showPhase();
});
$('end').addEventListener('click', () => {
  if (!confirm('End the interview now? You will go to the summary.')) return;
  session.stop(Date.now());
  showPhase();
});
window.addEventListener('beforeunload', (event) => {
  if (session && session.phase !== 'done') event.preventDefault();
});

/* Review */
const spent = (round) => `Prepared ${formatTime(round.prepMs)}, answered ${formatTime(round.answerMs)}`;

function summary() {
  const time = formatTime(session.finishedAt - session.startedAt);
  return `${session.rounds.length} of ${plural(session.questions.length, 'question')} in ${time}.`;
}

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function scoreList(scores) {
  const list = element('dl', '', 'scores');
  for (const [name, value] of Object.entries(scores)) {
    const row = document.createElement('div');
    row.append(element('dt', name), element('dd', `${value} / 5`));
    list.append(row);
  }
  return list;
}

const SCORES = (r) => ({ Confidence: r.confidence, Content: r.content, Structure: r.structure });

function feedbackNodes(owner, round) {
  const review = round.review;
  if (!review) return owner.feedback ? [element('p', 'You did not answer this question.', 'pending')] : [];
  if (review.status === 'waiting') return [element('p', 'Reviewing your answer…', 'pending')];
  if (review.status === 'skipped') return [element('p', review.message, 'pending')];
  if (review.status === 'failed') {
    const retry = element('button', 'Try again', 'quiet retry');
    retry.type = 'button';
    retry.addEventListener('click', () => queueReview(owner, round));
    return [element('p', review.message, 'error'), retry];
  }
  const advice = (label, text) => {
    const line = element('p', '', 'advice');
    line.append(element('strong', `${label}: `), text);
    return line;
  };
  const transcript = document.createElement('details');
  transcript.append(element('summary', 'What you said'), element('p', review.transcript));
  return [
    scoreList(SCORES(review)),
    advice('What worked', review.strength),
    advice('Try this', review.suggestion),
    transcript,
  ];
}

function roundItem(owner, round) {
  const item = document.createElement('li');
  const notes = round.notes.trim();
  item.append(
    element('h2', round.question),
    element('p', spent(round), 'hint digits'),
    ...feedbackNodes(owner, round),
    element('p', notes ? `Your notes:\n${notes}` : 'No notes for this question.', notes ? 'written' : 'written hint'),
  );
  return item;
}

function showOverall() {
  const average = averageScores(session.rounds);
  $('overall').replaceChildren(...(average ? [element('h2', 'Your average'), scoreList(SCORES(average))] : []));
}

// Updates one answer on the summary, if that interview is still on screen.
function showRound(owner, round) {
  if (owner !== session || session.phase !== 'done') return;
  $('review-list').children[session.rounds.indexOf(round)]?.replaceWith(roundItem(owner, round));
  showOverall();
}

function showReview() {
  clearInterval(timer);
  camera.turnOff();
  recorder.close();
  $('review-summary').textContent = summary();
  $('review-list').replaceChildren(...session.rounds.map((round) => roundItem(session, round)));
  showOverall();
  show('review');
  $('review-title').focus();
}

function resultText(round, i) {
  const lines = [`${i + 1}. ${round.question}`, spent(round)];
  const review = round.review;
  if (review?.status === 'done') {
    const scores = Object.entries(SCORES(review)).map(([name, value]) => `${name} ${value}/5`);
    lines.push('', scores.join(', '), `What worked: ${review.strength}`, `Try this: ${review.suggestion}`);
    lines.push('', `What you said: ${review.transcript}`);
  }
  lines.push('', `Notes: ${round.notes.trim() || 'none'}`);
  return lines.join('\n');
}

$('download').addEventListener('click', () => {
  const body = session.rounds.map(resultText).join('\n\n---\n\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`Interview practice\n${summary()}\n\n${body}\n`], { type: 'text/plain' }));
  link.download = 'interview-results.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
$('restart').addEventListener('click', () => show('setup'));

showSettings();
checkFeedback();
show('setup');
