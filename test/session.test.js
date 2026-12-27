import test from 'node:test';
import assert from 'node:assert/strict';
import { MINUTE, Session, formatTime, shuffle } from '../public/session.js';
import { QUESTIONS } from '../public/questions.js';

const start = (prep) => new Session({ questions: QUESTIONS, prepMs: prep * MINUTE, now: 0 });

function runToEnd(session, step = 250) {
  let now = 0;
  while (session.phase !== 'done') session.tick((now += step));
  return session;
}

for (const [prep, questions, minutes] of [[1, 5, 20], [2, 4, 20], [3, 3, 18]]) {
  test(`${prep} minute prep gives ${questions} questions in ${minutes} minutes`, () => {
    const session = runToEnd(start(prep));
    assert.equal(session.rounds.length, questions);
    assert.equal(session.finishedAt, minutes * MINUTE);
    assert.ok(session.rounds.every((r) => r.prepMs === prep * MINUTE && r.answerMs === 3 * MINUTE));
  });
}

test('finishing early leaves room for more questions, without repeats', () => {
  const session = start(1);
  let now = 0;
  while (session.phase !== 'done') session.advance((now += 30_000));
  assert.ok(session.rounds.length > 5);
  assert.equal(new Set(session.rounds.map((r) => r.question)).size, session.rounds.length);
});

test('the session never runs past 20 minutes', () => {
  const session = start(1);
  session.advance(10_000);
  runToEnd(session);
  assert.ok(session.finishedAt <= 20 * MINUTE);
});

test('waking from sleep does not invent questions or answer time', () => {
  const session = start(1);
  session.tick(10 * MINUTE);
  assert.equal(session.phase, 'answer');
  assert.equal(session.rounds.length, 1);
  assert.equal(session.round.prepMs, MINUTE);
  session.tick(60 * MINUTE);
  assert.equal(session.phase, 'done');
  assert.equal(session.round.answerMs, 3 * MINUTE);
});

test('stopping records the time spent so far', () => {
  const session = start(2);
  session.advance(30_000);
  session.stop(75_000);
  assert.equal(session.round.prepMs, 30_000);
  assert.equal(session.round.answerMs, 45_000);
});

test('helpers', () => {
  assert.equal(formatTime(61_000), '1:01');
  assert.equal(formatTime(-5), '0:00');
  assert.deepEqual(shuffle(QUESTIONS).sort(), [...QUESTIONS].sort());
});
