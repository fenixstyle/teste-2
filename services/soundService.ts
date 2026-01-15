// Simple synth for RPG sound effects using Web Audio API
// No external assets required.

let audioCtx: AudioContext | null = null;

const getCtx = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  }
  return audioCtx;
};

const createOscillator = (type: OscillatorType, freq: number, duration: number, vol = 0.1) => {
  const ctx = getCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + duration);
};

const playNoise = (duration: number) => {
    const ctx = getCtx();
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    
    // Lowpass filter for "thud" or "slash" texture
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1000;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
};

export const playSFX = (type?: string) => {
  if (!type) return;

  switch (type) {
    case 'attack':
      // Metal slash
      playNoise(0.2);
      createOscillator('sawtooth', 600, 0.1, 0.05);
      break;
    case 'defense':
      // Metal clank
      createOscillator('square', 150, 0.2, 0.1);
      playNoise(0.1);
      break;
    case 'magic':
      // Sparkle
      createOscillator('sine', 880, 0.5, 0.05);
      setTimeout(() => createOscillator('sine', 1100, 0.4, 0.05), 100);
      setTimeout(() => createOscillator('sine', 1320, 0.3, 0.05), 200);
      break;
    case 'damage':
      // Low thud
      createOscillator('sawtooth', 80, 0.3, 0.2);
      playNoise(0.3);
      break;
    case 'heal':
      // Rising chime
      createOscillator('sine', 300, 1, 0.05);
      setTimeout(() => createOscillator('sine', 400, 1, 0.05), 200);
      break;
    case 'travel':
      // Wind/Step
      playNoise(0.5);
      break;
  }
};