import {
  getNaturalDisasterState,
  type NaturalDisasterKind,
} from '../shared/naturalDisasters';

const DISASTER_LABELS: Record<NaturalDisasterKind, string> = {
  earthquake: 'Earthquake',
  erosion: 'Erosion warning',
  'flash-flood': 'Flash flood',
};

export class NaturalDisasterAlerts {
  private audioContext: AudioContext | null = null;
  private currentEventId: number | null = null;
  private sirenInterval: number | null = null;
  private readonly banner: HTMLElement;

  constructor(banner: HTMLElement) {
    this.banner = banner;
    document.addEventListener('pointerdown', this.unlockAudio, { once: true });
    document.addEventListener('keydown', this.unlockAudio, { once: true });
  }

  update(now: number, sheltered: boolean): void {
    const disaster = getNaturalDisasterState(now);
    if (!disaster) {
      this.banner.hidden = true;
      this.stopSiren();
      this.currentEventId = null;
      return;
    }

    this.banner.hidden = false;
    this.banner.dataset.phase = disaster.phase;
    const label = DISASTER_LABELS[disaster.kind];
    if (disaster.phase === 'warning') {
      this.setBannerText(`${label} warning - move indoors and take cover.`);
      if (this.currentEventId !== disaster.id) {
        this.currentEventId = disaster.id;
        this.startSiren();
      }
      return;
    }

    this.stopSiren();
    this.setBannerText(
      sheltered
        ? `${label} underway - stay inside until the all-clear.`
        : `${label} underway - take cover inside a building.`
    );
  }

  private setBannerText(message: string): void {
    if (this.banner.textContent !== message) this.banner.textContent = message;
  }

  private readonly unlockAudio = (): void => {
    if (typeof window.AudioContext !== 'function' || this.audioContext) return;
    this.audioContext = new AudioContext();
    void this.audioContext.resume().catch((error: unknown) => {
      console.warn('Could not enable the town alert siren:', error);
    });
  };

  private startSiren(): void {
    this.stopSiren();
    this.playSirenTone();
    this.sirenInterval = window.setInterval(() => this.playSirenTone(), 2600);
  }

  private stopSiren(): void {
    if (this.sirenInterval !== null) {
      window.clearInterval(this.sirenInterval);
      this.sirenInterval = null;
    }
  }

  private playSirenTone(): void {
    const context = this.audioContext;
    if (!context || context.state !== 'running') return;

    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const startAt = context.currentTime;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(680, startAt);
    oscillator.frequency.linearRampToValueAtTime(940, startAt + 0.24);
    oscillator.frequency.linearRampToValueAtTime(680, startAt + 0.48);
    volume.gain.setValueAtTime(0.0001, startAt);
    volume.gain.exponentialRampToValueAtTime(0.035, startAt + 0.04);
    volume.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.5);
    oscillator.connect(volume);
    volume.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + 0.52);
  }
}
