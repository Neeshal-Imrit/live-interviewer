// Sends one recorded answer for review and describes the outcome.
const MIN_ANSWER_MS = 3000;

// Returns { status: 'done', ...scores } or { status: 'skipped' | 'failed', message }.
export async function requestReview({ question, recording, answerMs }) {
  if (answerMs < MIN_ANSWER_MS) return { status: 'skipped', message: 'This answer was too short to review.' };
  if (!recording) return { status: 'skipped', message: 'There is no recording of this answer.' };
  try {
    const response = await fetch(`/api/review?${new URLSearchParams({ question })}`, {
      method: 'POST',
      headers: { 'Content-Type': recording.type },
      body: recording,
    });
    const data = await response.json();
    if (!response.ok) return { status: 'failed', message: data.error };
    if (!data.heard) return { status: 'skipped', message: 'No speech was heard in this answer.' };
    return { status: 'done', ...data };
  } catch {
    return { status: 'failed', message: 'The app could not be reached. Check that it is still running, then try again.' };
  }
}

export function averageScores(rounds) {
  const done = rounds.map((round) => round.review).filter((review) => review?.status === 'done');
  if (done.length === 0) return null;
  const average = (name) => Math.round((done.reduce((sum, r) => sum + r[name], 0) / done.length) * 10) / 10;
  return { confidence: average('confidence'), content: average('content'), structure: average('structure') };
}
