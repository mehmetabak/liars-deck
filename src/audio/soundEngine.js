// Procedural Web Audio API Sound Engine
// Zero external audio files required - 100% zero-latency synthetic audio

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.heartbeatInterval = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  ensureContext() {
    this.init();
    return this.ctx && this.ctx.state === 'running';
  }

  // Soft Balatro UI blip for button hover
  playHover() {
    if (!this.enabled || !this.ensureContext()) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.04);
    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.05);
  }

  // Satisfying tactile button click
  playClick() {
    if (!this.enabled || !this.ensureContext()) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.09);
  }

  // Card slide / deal whoosh
  playCardSlide() {
    if (!this.enabled || !this.ensureContext()) return;
    const bufferSize = this.ctx.sampleRate * 0.12;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.12);
    filter.Q.value = 3;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start();
  }

  // Card select/toggle pop
  playCardSelect(selected = true) {
    if (!this.enabled || !this.ensureContext()) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = selected ? 350 : 500;
    const endFreq = selected ? 700 : 280;
    osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + 0.07);
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.08);
  }

  // Chip clink
  playChipClink() {
    if (!this.enabled || !this.ensureContext()) return;
    [2400, 3100].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq + Math.random() * 80, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.06 + idx * 0.02);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.1);
    });
  }

  // Revolver cylinder spin (rhythmic rapid clicks)
  playRevolverSpin(duration = 1.0) {
    if (!this.enabled || !this.ensureContext()) return;
    const clickCount = 14;
    const interval = duration / clickCount;
    for (let i = 0; i < clickCount; i++) {
      const time = this.ctx.currentTime + i * interval + (Math.random() * 0.01);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1200 + Math.random() * 300, time);
      gain.gain.setValueAtTime(0.07, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.015);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(time);
      osc.stop(time + 0.02);
    }
  }

  // Revolver hammer cock
  playHammerCock() {
    if (!this.enabled || !this.ensureContext()) return;
    // Double mechanical latch
    [0, 0.06].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 800 : 1400, this.ctx.currentTime + offset);
      gain.gain.setValueAtTime(0.12, this.ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + offset + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(this.ctx.currentTime + offset);
      osc.stop(this.ctx.currentTime + offset + 0.05);
    });
  }

  // Russian roulette dry fire click (empty chamber)
  playTriggerClick() {
    if (!this.enabled || !this.ensureContext()) return;
    // Hollow metallic snap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(900, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, this.ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.09);

    // High snap component
    const snap = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(2400, this.ctx.currentTime);
    snapGain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    snapGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.02);
    snap.connect(snapGain);
    snapGain.connect(this.ctx.destination);
    snap.start();
    snap.stop(this.ctx.currentTime + 0.03);
  }

  // Gunshot BANG! (Loaded chamber fired)
  playGunshotBang() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // 1. Low sub-bass thump
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(140, now);
    subOsc.frequency.exponentialRampToValueAtTime(25, now + 0.6);
    subGain.gain.setValueAtTime(0.8, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.7);

    // 2. Explosive noise blast
    const bufferSize = this.ctx.sampleRate * 0.8;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.15));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3500, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.7);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.9, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);
    noise.start(now);
  }

  // Dramatic tension heartbeat
  startHeartbeat(bpm = 90) {
    if (!this.enabled) return;
    this.stopHeartbeat();
    const intervalMs = (60 / bpm) * 1000;
    const beat = () => {
      if (!this.ensureContext()) return;
      const now = this.ctx.currentTime;
      // Lub
      const o1 = this.ctx.createOscillator();
      const g1 = this.ctx.createGain();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(70, now);
      o1.frequency.exponentialRampToValueAtTime(35, now + 0.12);
      g1.gain.setValueAtTime(0.25, now);
      g1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o1.connect(g1);
      g1.connect(this.ctx.destination);
      o1.start(now);
      o1.stop(now + 0.14);

      // Dub (slightly delayed)
      const o2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(55, now + 0.15);
      o2.frequency.exponentialRampToValueAtTime(30, now + 0.28);
      g2.gain.setValueAtTime(0.2, now + 0.15);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      o2.connect(g2);
      g2.connect(this.ctx.destination);
      o2.start(now + 0.15);
      o2.stop(now + 0.3);
    };
    beat();
    this.heartbeatInterval = setInterval(beat, intervalMs);
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // Dramatic "LIAR!" alarm buzz
  playLiarAlarm() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;
    [0, 0.15, 0.3].forEach(offset => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now + offset);
      osc.frequency.setValueAtTime(190, now + offset + 0.08);
      gain.gain.setValueAtTime(0.25, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  // Balatro retro victory chord
  playVictory() {
    if (!this.enabled || !this.ensureContext()) return;
    const chords = [261.63, 329.63, 392.00, 523.25, 659.25];
    const now = this.ctx.currentTime;
    chords.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const time = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.2, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.5);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(time);
      osc.stop(time + 0.55);
    });
  }

  // Visceral, explosive glass shattering sound (Bullet impact + cracking + crystal shard scatter)
  playGlassShatter() {
    if (!this.enabled || !this.ensureContext()) return;
    const now = this.ctx.currentTime;

    // 1. Initial sharp impact transient (Bullet striking glass surface)
    const crackOsc = this.ctx.createOscillator();
    const crackGain = this.ctx.createGain();
    crackOsc.type = 'sawtooth';
    crackOsc.frequency.setValueAtTime(2800, now);
    crackOsc.frequency.exponentialRampToValueAtTime(100, now + 0.08);
    crackGain.gain.setValueAtTime(0.40, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    crackOsc.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crackOsc.start(now);
    crackOsc.stop(now + 0.09);

    // 2. Heavy explosive burst of splintering glass noise
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.45);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.09));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(4200, now);
    noiseFilter.Q.setValueAtTime(2.8, now);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.45, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.40);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);
    noise.start(now);
    noise.stop(now + 0.45);

    // 3. Resonant crystal glass tinkling and high-frequency shard ringing
    const chimeFreqs = [3400, 4800, 6200, 7500, 8900];
    chimeFreqs.forEach((freq, idx) => {
      const chime = this.ctx.createOscillator();
      const chimeGain = this.ctx.createGain();
      chime.type = 'sine';
      const chimeTime = now + idx * 0.025;
      chime.frequency.setValueAtTime(freq + (Math.random() - 0.5) * 250, chimeTime);
      chimeGain.gain.setValueAtTime(0.15 / (idx + 1), chimeTime);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, chimeTime + 0.45 + idx * 0.08);

      chime.connect(chimeGain);
      chimeGain.connect(this.ctx.destination);
      chime.start(chimeTime);
      chime.stop(chimeTime + 0.65);
    });
  }
}

export const soundEngine = new SoundEngine();
