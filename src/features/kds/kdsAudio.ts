let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) return null;

  if (!sharedAudioContext) {
    sharedAudioContext = new AudioCtx();
  }

  return sharedAudioContext;
}

/**
 * Memainkan bunyi chime 2-nada ramah dapur (Web Audio API) untuk menandai pesanan baru di KDS.
 */
export function playKdsChime(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes: Array<{ freq: number; start: number; duration: number }> = [
      { freq: 880, start: now, duration: 0.16 }, // A5
      { freq: 1174.66, start: now + 0.16, duration: 0.28 }, // D6
    ];

    for (const note of notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();

      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(note.freq, note.start);

      gain.gain.setValueAtTime(0.0001, note.start);
      gain.gain.exponentialRampToValueAtTime(0.24, note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);

      oscillator.connect(gain);
      gain.connect(ctx.destination);

      oscillator.start(note.start);
      oscillator.stop(note.start + note.duration + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Memainkan bunyi chime 3-nada lembut untuk memberi tahu mahasiswa bahwa pesanan siap diambil.
 */
export function playOrderReadyChime(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const notes: Array<{ freq: number; start: number; duration: number }> = [
      { freq: 659.25, start: now, duration: 0.14 }, // E5
      { freq: 880, start: now + 0.14, duration: 0.14 }, // A5
      { freq: 1318.51, start: now + 0.28, duration: 0.32 }, // E6
    ];

    for (const note of notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.freq, note.start);

      gain.gain.setValueAtTime(0.0001, note.start);
      gain.gain.exponentialRampToValueAtTime(0.2, note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, note.start + note.duration);

      oscillator.connect(gain);
      gain.connect(ctx.destination);

      oscillator.start(note.start);
      oscillator.stop(note.start + note.duration + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}
