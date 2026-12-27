import { QUESTIONS } from './questions.js';
import { Camera } from './camera.js';
import { MINUTE, Session, formatTime, shuffle } from './session.js';

const $ = (id) => document.getElementById(id);
const screens = ['setup', 'interview', 'review'];
let session = null;
let timer = null;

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

$('setup-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const { count, prep, answer } = settings();
  session = new Session({
    questions: shuffle(QUESTIONS).slice(0, count),
    prepMs: prep * MINUTE,
    answerMs: answer * MINUTE,
    now: Date.now(),
  });
  show('interview');
  showPhase();
  timer = setInterval(update, 250);
});

/* Interview */
function showPhase() {
  if (session.phase === 'done') return showReview();
  const number = session.rounds.length;
  const total = session.questions.length;
  const left = session.questionsLeft;
  const leftText = left === 0 ? 'Last question' : `${plural(left, 'question')} left after this one`;
  const preparing = session.phase === 'prep';
  $('interview').dataset.phase = session.phase;
  $('progress').textContent = `Question ${number} of ${total}`;
  $('left').textContent = leftText;
  $('phase').textContent = preparing ? 'Prepare your answer' : 'Answer out loud';
  $('question').textContent = session.round.question;
  $('advance').textContent = preparing ? 'Start answering now' : 'Finish answer';
  $('announce').textContent = preparing
    ? `Question ${number} of ${total}. ${leftText}. ${session.round.question} Prepare your answer.`
    : 'Preparation is over. Answer out loud now.';
  if (preparing) {
    $('notes-label').textContent = `Notes for question ${number}`;
    $('notes').value = '';
  }
  showTime();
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

function showReview() {
  clearInterval(timer);
  camera.turnOff();
  $('review-summary').textContent = summary();
  $('review-list').replaceChildren(...session.rounds.map((round) => {
    const item = document.createElement('li');
    const title = document.createElement('h2');
    const times = document.createElement('p');
    const notes = document.createElement('p');
    title.textContent = round.question;
    times.textContent = spent(round);
    times.className = 'hint digits';
    notes.textContent = round.notes.trim() || 'No notes for this question.';
    notes.className = round.notes.trim() ? 'written' : 'written hint';
    item.append(title, times, notes);
    return item;
  }));
  show('review');
  $('review-title').focus();
}

$('download').addEventListener('click', () => {
  const body = session.rounds
    .map((round, i) => `${i + 1}. ${round.question}\n${spent(round)}\n\n${round.notes.trim() || '(no notes)'}`)
    .join('\n\n---\n\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([`Interview practice\n${summary()}\n\n${body}\n`], { type: 'text/plain' }));
  link.download = 'interview-notes.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
$('restart').addEventListener('click', () => show('setup'));

showSettings();
show('setup');
