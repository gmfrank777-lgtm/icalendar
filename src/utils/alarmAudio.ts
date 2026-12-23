let sharedAudioCtx: AudioContext | null = null;
let ringIntervalId: number | null = null;
let autoStopTimerId: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks the Web AudioContext on the first user gesture so scheduled alarms
 * can reliably play sound even when firing later in the background.
 */
export function unlockAlarmAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // ignore audio unlock failures
  }
}

function playSingleChimePattern(): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    void ctx.resume();
  }

  // Pleasant ascending bell chime (C5 -> E5 -> G5 -> C6)
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const baseTime = ctx.currentTime + 0.02;

  notes.forEach((freq, idx) => {
    const start = baseTime + idx * 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.45);
  });
}

export function startAlarmSound(maxDurationMs = 45_000): void {
  stopAlarmSound();
  if (typeof window === 'undefined') return;

  try {
    playSingleChimePattern();
    ringIntervalId = window.setInterval(() => {
      try {
        playSingleChimePattern();
      } catch {
        // ignore audio errors
      }
    }, 2400);

    autoStopTimerId = window.setTimeout(() => {
      stopAlarmSound();
    }, maxDurationMs);
  } catch {
    // ignore Web Audio failures on unsupported environments
  }
}

export function stopAlarmSound(): void {
  if (typeof window === 'undefined') return;
  if (ringIntervalId !== null) {
    window.clearInterval(ringIntervalId);
    ringIntervalId = null;
  }
  if (autoStopTimerId !== null) {
    window.clearTimeout(autoStopTimerId);
    autoStopTimerId = null;
  }
}
