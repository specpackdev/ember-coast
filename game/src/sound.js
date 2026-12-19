// Sound, all synthesised: the engine hum follows throttle and speed, wind
// rises with airspeed, a chime marks a ring, a thud a touchdown. The audio
// context is only made after a user gesture, as browsers require.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: a saw pair an octave apart through a low-pass.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineA = ctx.createOscillator();
    this.engineA.type = 'sawtooth';
    this.engineA.frequency.value = 62;
    this.engineB = ctx.createOscillator();
    this.engineB.type = 'triangle';
    this.engineB.frequency.value = 124;
    this.engineA.connect(this.engineFilter);
    this.engineB.connect(this.engineFilter);
    this.engineA.start();
    this.engineB.start();

    // Wind: a looping noise buffer through a band-pass.
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buffer;
    this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.wind.start();
  }

  // Follow the plane every frame: pitch of the hum from RPM, loudness from
  // throttle; wind from airspeed.
  update(plane, alive) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const rpm = 0.35 + plane.throttle * 0.65;
    this.engineA.frequency.setTargetAtTime(52 + rpm * 70, now, 0.08);
    this.engineB.frequency.setTargetAtTime(104 + rpm * 140, now, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + rpm * 700, now, 0.1);
    this.engineGain.gain.setTargetAtTime(alive ? 0.10 + plane.throttle * 0.13 : 0.02, now, 0.1);
    const wind = Math.min(1, plane.speed / 135);
    this.windGain.gain.setTargetAtTime(alive ? 0.02 + wind * 0.05 : 0.01, now, 0.2);
    this.windFilter.frequency.setTargetAtTime(400 + wind * 900, now, 0.2);
  }

  // A short tone: the ring chime and the end-of-flight notes.
  tone(frequency, duration, type = 'sine', volume = 0.16, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(gain).connect(this.master);
    osc.start(at);
    osc.stop(at + duration + 0.05);
  }

  ring() {
    this.tone(880, 0.25, 'sine', 0.14);
    this.tone(1320, 0.3, 'sine', 0.08, 0.07);
  }

  touchdown(good) {
    this.tone(good ? 220 : 110, 0.4, 'triangle', 0.22);
    this.tone(good ? 330 : 82, 0.6, 'sine', 0.14, 0.12);
  }

  crash() {
    this.tone(70, 1.1, 'sawtooth', 0.28);
    this.tone(46, 1.4, 'triangle', 0.2, 0.08);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
