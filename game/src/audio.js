// All of Verdant Acres' sound, synthesised with WebAudio — no audio files.
// A soft thud for planting, a falling patter for watering, a bright arpeggio for
// harvesting, a two-note ding for coins, and a gentle chime when a day ends.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, when = 0, slideTo = 0) {
    const audio = ensure();
    if (!audio || muted) return;
    const start = audio.currentTime + when;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo > 0) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function patter() {
    const audio = ensure();
    if (!audio || muted) return;
    const length = Math.floor(audio.sampleRate * 0.28);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) * 0.35;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.8;
    const gain = audio.createGain();
    gain.gain.value = 0.5;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
  }

  return {
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(180, 0.12, 'sine', 0.25, 0, 90);
      tone(520, 0.08, 'triangle', 0.12, 0.02);
    },
    water() {
      patter();
      tone(660, 0.25, 'sine', 0.08, 0.05, 330);
    },
    harvest() {
      tone(523, 0.1, 'triangle', 0.2);
      tone(659, 0.1, 'triangle', 0.2, 0.08);
      tone(784, 0.16, 'triangle', 0.22, 0.16);
    },
    coin() {
      tone(988, 0.09, 'sine', 0.18);
      tone(1319, 0.14, 'sine', 0.18, 0.07);
    },
    error() {
      tone(140, 0.16, 'square', 0.1, 0, 110);
    },
    dayEnd() {
      tone(392, 0.14, 'triangle', 0.18);
      tone(523, 0.14, 'triangle', 0.18, 0.12);
      tone(659, 0.22, 'triangle', 0.18, 0.24);
    },
    seasonEnd() {
      [523, 659, 784, 1047].forEach((frequency, index) => tone(frequency, 0.22, 'triangle', 0.18, index * 0.14));
    },
  };
}
