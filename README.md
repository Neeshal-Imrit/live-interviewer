# Live interviewer

Timed behavioral interview practice for students, running on your own computer.

## Run it

1. Install [Node.js](https://nodejs.org) 20 or later.
2. Open a terminal in this folder and run `npm start`. There is nothing else to install.
3. Open http://localhost:3000 in Chrome.

If port 3000 is taken, use another one: `PORT=3001 npm start` on Mac or Linux, or `$env:PORT=3001; npm start` in Windows PowerShell.

## How a session works

- The student chooses 1 to 10 questions, 2 to 5 minutes to answer each one, and 1 to 3 minutes to prepare.
- There is no overall time limit. The interview ends after the last question.
- The screen shows the current question number and how many are left.
- The camera is optional and can be switched at any time. Video stays in the browser and is never recorded.
- Notes are kept for each question and can be downloaded at the end. Closing the page clears them.

## Change it

- Questions: `public/questions.js`
- Setting ranges and defaults: the form in `public/index.html`
- Tests: `npm test`
