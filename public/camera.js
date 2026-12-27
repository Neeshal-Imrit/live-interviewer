// Shows the student their own video. Nothing is recorded or sent anywhere.
const MESSAGES = {
  NotAllowedError: 'Camera access is blocked. Allow it in your browser’s site settings, then try again.',
  NotFoundError: 'No camera was found on this computer.',
  NotReadableError: 'The camera is being used by another app. Close that app, then try again.',
};

export class Camera {
  constructor(onChange) {
    this.onChange = onChange; // Called with { on, stream, error }
    this.stream = null;
    this.wanted = false;
  }

  async turnOn() {
    if (this.wanted) return;
    this.wanted = true;
    try {
      if (!navigator.mediaDevices) throw new Error('unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 } },
        audio: false,
      });
      if (!this.wanted || this.stream) {
        // Switched off while the browser was still asking for permission.
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.stream = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (this.stream === stream) this.turnOff('The camera was disconnected.');
      });
      this.onChange({ on: true, stream, error: '' });
    } catch (err) {
      if (this.wanted) this.turnOff(MESSAGES[err.name] ?? 'The camera could not be started.');
    }
  }

  turnOff(error = '') {
    this.wanted = false;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    this.onChange({ on: false, stream: null, error });
  }
}
