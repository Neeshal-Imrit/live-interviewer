# Live interviewer

A 20-minute behavioral interview for students, running on your own computer.

## Run it

1. Install [Node.js](https://nodejs.org) 20 or later.
2. Open a terminal in this folder and run `npm start`. There is nothing else to install.
3. Open http://localhost:3000 in Chrome.

If port 3000 is taken, use another one: `PORT=3001 npm start` on Mac or Linux, or `$env:PORT=3001; npm start` in Windows PowerShell.

## How a session works

- Each question starts with 3 minutes of preparation (the student can choose 1 or 2 instead), then up to 3 minutes to answer.
- A new question starts only if there is time to prepare and answer for at least a minute. With 3 minutes of preparation, a full session therefore ends at 18 minutes.
- The camera is optional and can be switched at any time. Video stays in the browser and is never recorded.
- Notes are kept for each question and can be downloaded at the end. Closing the page clears them.

## Change it

- Questions: `public/questions.js`
- Times: the values at the top of `public/session.js`
- Tests: `npm test`
