type RadioTrack = {
  name: string;
  melody: number[];
  bass: number[];
};

const RADIO_TRACKS: RadioTrack[] = [
  {
    name: 'Harbor Drive',
    melody: [523, 659, 784, 659, 587, 698, 880, 698],
    bass: [131, 165, 196, 165],
  },
  {
    name: 'Sunrise Loop',
    melody: [392, 494, 587, 659, 587, 494, 440, 494],
    bass: [98, 123, 147, 165],
  },
];

export class VehicleRadio {
  private audioContext: AudioContext | null = null;
  private isPlaying = false;
  private trackIndex = 0;
  private step = 0;
  private timer: number | null = null;

  get playing(): boolean {
    return this.isPlaying;
  }

  get trackName(): string {
    const track = RADIO_TRACKS[this.trackIndex];
    if (!track) throw new Error('The selected radio track is unavailable.');
    return track.name;
  }

  get nextTrackName(): string {
    const nextIndex = (this.trackIndex + 1) % RADIO_TRACKS.length;
    const track = RADIO_TRACKS[nextIndex];
    if (!track) throw new Error('The next radio track is unavailable.');
    return track.name;
  }

  toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    if (typeof window.AudioContext !== 'function') return false;

    this.audioContext ??= new AudioContext();
    void this.audioContext.resume().then(() => {
      if (!this.isPlaying) return;
      this.step = 0;
      this.playNextNote();
    }).catch((error: unknown) => {
      this.isPlaying = false;
      console.warn('Could not start the in-car radio:', error);
    });
    this.isPlaying = true;
    return true;
  }

  nextTrack(): string {
    this.trackIndex = (this.trackIndex + 1) % RADIO_TRACKS.length;
    this.step = 0;
    if (this.isPlaying) {
      if (this.timer !== null) window.clearTimeout(this.timer);
      this.playNextNote();
    }
    return this.trackName;
  }

  private stop(): void {
    this.isPlaying = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private playNextNote(): void {
    const context = this.audioContext;
    const track = RADIO_TRACKS[this.trackIndex];
    if (!this.isPlaying || !context || !track) return;

    const melodyFrequency = track.melody[this.step % track.melody.length];
    const bassFrequency = track.bass[this.step % track.bass.length];
    if (melodyFrequency === undefined || bassFrequency === undefined) {
      throw new Error('The selected radio track has an invalid note.');
    }
    this.playTone(context, melodyFrequency, 0.018, 0.22, 'triangle');
    this.playTone(context, bassFrequency, 0.008, 0.25, 'sine');
    this.step += 1;
    this.timer = window.setTimeout(() => this.playNextNote(), 280);
  }

  private playTone(
    context: AudioContext,
    frequency: number,
    volume: number,
    duration: number,
    waveform: OscillatorType
  ): void {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startAt = context.currentTime;
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + 0.02);
  }
}
