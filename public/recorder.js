// Records spoken answers. Audio stays in memory until it is sent for review.
const FORMATS = [
  { record: 'audio/webm;codecs=opus', send: 'audio/webm' },
  { record: 'audio/mp4', send: 'audio/m4a' }, // Safari
];
const MESSAGES = {
  NotAllowedError: 'Microphone access is blocked. Allow it in your browser’s site settings, or switch feedback off.',
  NotFoundError: 'No microphone was found. Connect one, or switch feedback off.',
  NotReadableError: 'The microphone is being used by another app. Close that app, or switch feedback off.',
};

export class Recorder {
  stream = null;
  current = null;

  async open() {
    this.format = FORMATS.find((f) => globalThis.MediaRecorder?.isTypeSupported(f.record));
    if (!this.format) throw new Error('This browser cannot record audio. Use Chrome, or switch feedback off.');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      throw new Error(MESSAGES[err.name] ?? 'The microphone could not be started. Switch feedback off to continue.');
    }
  }

  // Resolves with the recording once stop() is called, or null if there is none.
  start() {
    if (!this.stream?.active) return Promise.resolve(null);
    return new Promise((resolve) => {
      const chunks = [];
      const recorder = new MediaRecorder(this.stream, { mimeType: this.format.record, audioBitsPerSecond: 32_000 });
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: this.format.send });
        resolve(blob.size ? blob : null);
      };
      recorder.start();
      this.current = recorder;
    });
  }

  stop() {
    if (this.current?.state === 'recording') this.current.stop();
    this.current = null;
  }

  close() {
    this.stop();
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
  }
}
