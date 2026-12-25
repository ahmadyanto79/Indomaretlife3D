(function(global) {
  'use strict';

  function AudioEngine() {
    this.ctx = null;
    this.initialized = false;
    this.muted = false;

    this.musicVol = 0.55;
    this.sfxVol = 0.80;
    this.ambientVol = 0.45;

    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.indoorAmbientGain = null;
    this.outdoorAmbientGain = null;

    this.bgmTimer = null;
    this.bgmStep = 0;
    this.trafficTimer = null;
    this.isPaused = false;
    this.indoorMix = 0.7;
  }

  AudioEngine.prototype.init = function() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function() {});
      }
      return;
    }
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.musicGain.gain.value = this.musicVol * 0.42;
      this.sfxGain.gain.value = this.sfxVol * 0.75;
      this.ambientGain.gain.value = this.ambientVol * 0.50;

      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.ambientGain.connect(this.ctx.destination);

      this.initialized = true;
      this._startAmbientSoundscape();
      this._startMusicLoop();
    } catch (e) {
      console.warn('Audio init failed:', e);
    }
  };

  AudioEngine.prototype.unlock = function() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function() {});
    }
  };

  AudioEngine.prototype.setVolumes = function(music, sfx, ambient) {
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.ambientVol = Math.max(0, Math.min(1, ambient));

    if (!this.initialized || !this.ctx) return;
    var now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.42, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.75, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.ambientVol * 0.50, now, 0.05);
  };

  AudioEngine.prototype.setIndoorMix = function(isInside) {
    this.indoorMix = isInside ? 0.85 : 0.15;
    if (!this.initialized || !this.ctx || !this.indoorAmbientGain || !this.outdoorAmbientGain) return;
    var now = this.ctx.currentTime;
    this.indoorAmbientGain.gain.setTargetAtTime(this.indoorMix, now, 0.25);
    this.outdoorAmbientGain.gain.setTargetAtTime(1.0 - this.indoorMix * 0.75, now, 0.25);
  };

  AudioEngine.prototype.pauseAll = function() {
    this.isPaused = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(function() {});
    }
  };

  AudioEngine.prototype.resumeAll = function() {
    this.isPaused = false;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(function() {});
    }
  };

  // Create continuous pink noise buffer for AC hum & street ambiance
  AudioEngine.prototype._createNoiseBuffer = function(seconds) {
    var sr = this.ctx.sampleRate;
    var len = Math.floor(sr * seconds);
    var buf = this.ctx.createBuffer(1, len, sr);
    var data = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.45;
    }
    return buf;
  };

  AudioEngine.prototype._startAmbientSoundscape = function() {
    if (!this.ctx) return;
    var noiseBuf = this._createNoiseBuffer(3.0);

    // 1. Indoor AC & Chiller compressor gentle hum
    var acSrc = this.ctx.createBufferSource();
    acSrc.buffer = noiseBuf;
    acSrc.loop = true;

    var acFilter = this.ctx.createBiquadFilter();
    acFilter.type = 'lowpass';
    acFilter.frequency.value = 260;

    var humOsc = this.ctx.createOscillator();
    humOsc.type = 'sine';
    humOsc.frequency.value = 100;
    var humGain = this.ctx.createGain();
    humGain.gain.value = 0.035;

    this.indoorAmbientGain = this.ctx.createGain();
    this.indoorAmbientGain.gain.value = this.indoorMix;

    acSrc.connect(acFilter);
    acFilter.connect(this.indoorAmbientGain);
    humOsc.connect(humGain);
    humGain.connect(this.indoorAmbientGain);
    this.indoorAmbientGain.connect(this.ambientGain);

    acSrc.start();
    humOsc.start();

    // 2. Outdoor street wind & distant road ambiance
    var roadSrc = this.ctx.createBufferSource();
    roadSrc.buffer = noiseBuf;
    roadSrc.loop = true;

    var roadFilter = this.ctx.createBiquadFilter();
    roadFilter.type = 'bandpass';
    roadFilter.frequency.value = 340;
    roadFilter.Q.value = 0.7;

    this.outdoorAmbientGain = this.ctx.createGain();
    this.outdoorAmbientGain.gain.value = 0.4;

    roadSrc.connect(roadFilter);
    roadFilter.connect(this.outdoorAmbientGain);
    this.outdoorAmbientGain.connect(this.ambientGain);
    roadSrc.start();

    // 3. Occasional distant street motorcycle / bird sound outside
    var self = this;
    this.trafficTimer = setInterval(function() {
      if (!self.initialized || self.isPaused || self.ambientVol <= 0.01) return;
      if (Math.random() < 0.45) {
        self._playDistantVehiclePass();
      } else if (Math.random() < 0.30) {
        self._playSoftBirdChirp();
      }
    }, 3400);
  };

  AudioEngine.prototype._playDistantVehiclePass = function() {
    if (!this.ctx || !this.outdoorAmbientGain) return;
    var now = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    var filter = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    var baseFreq = 68 + Math.random() * 48;
    osc.frequency.setValueAtTime(baseFreq * 1.15, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 1.4);

    filter.type = 'lowpass';
    filter.frequency.value = 210;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.45);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.outdoorAmbientGain);
    osc.start(now);
    osc.stop(now + 1.55);
  };

  AudioEngine.prototype._playSoftBirdChirp = function() {
    if (!this.ctx || !this.outdoorAmbientGain) return;
    var now = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = 'sine';
    var f = 2200 + Math.random() * 800;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(f * 0.9, now + 0.18);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.025, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.outdoorAmbientGain);
    osc.start(now);
    osc.stop(now + 0.22);
  };

  // Cheerful Minimarket Lo-Fi / Bossa Pop Background Music
  AudioEngine.prototype._startMusicLoop = function() {
    var self = this;
    var chords = [
      [261.63, 329.63, 392.00, 493.88], // Cmaj7
      [220.00, 261.63, 329.63, 392.00], // Am7
      [293.66, 349.23, 440.00, 523.25], // Dm7
      [196.00, 246.94, 293.66, 349.23]  // G7
    ];
    var bassNotes = [130.81, 110.00, 146.83, 98.00];
    var melody = [
      523.25, 0, 659.25, 587.33, 523.25, 0, 392.00, 440.00,
      523.25, 587.33, 659.25, 0, 783.99, 659.25, 587.33, 0
    ];

    this.bgmTimer = setInterval(function() {
      if (!self.initialized || self.isPaused || self.musicVol <= 0.01 || !self.ctx) return;
      var now = self.ctx.currentTime;
      var step = self.bgmStep % 16;
      var bar = Math.floor(step / 4);

      // Soft Rhodes chord on beats 0 and 2 of each bar
      if (step % 4 === 0 || step % 4 === 2) {
        var chord = chords[bar];
        for (var i = 0; i < chord.length; i++) {
          self._playTone(chord[i], 'triangle', now, 0.72, 0.055, self.musicGain);
        }
      }

      // Warm bass on beat 0 & syncopated beat 3
      if (step % 4 === 0 || step % 4 === 3) {
        self._playTone(bassNotes[bar], 'sine', now, 0.36, 0.14, self.musicGain);
      }

      // Light pleasant melody pluck
      var m = melody[step];
      if (m > 0) {
        self._playTone(m, 'sine', now, 0.28, 0.065, self.musicGain);
      }

      self.bgmStep++;
    }, 340);
  };

  AudioEngine.prototype._playTone = function(freq, type, startTime, dur, peak, dest) {
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peak, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  };

  // ==================== SOUND EFFECTS (SFX) ====================
  AudioEngine.prototype.playIntroJingle = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    var notes = [523.25, 659.25, 783.99, 1046.50];
    for (var i = 0; i < notes.length; i++) {
      this._playTone(notes[i], 'triangle', now + i * 0.11, 0.55, 0.22, this.sfxGain);
    }
  };

  AudioEngine.prototype.playDoorChime = function() {
    if (!this.initialized || !this.ctx) return;
    var now = this.ctx.currentTime;
    // Classic 2-tone minimarket "Ting-Nong!"
    this._playTone(659.25, 'sine', now, 0.38, 0.24, this.sfxGain);
    this._playTone(1318.5, 'triangle', now, 0.24, 0.08, this.sfxGain);
    this._playTone(523.25, 'sine', now + 0.24, 0.55, 0.26, this.sfxGain);
    this._playTone(1046.5, 'triangle', now + 0.24, 0.35, 0.08, this.sfxGain);
  };

  AudioEngine.prototype.playBeep = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(2350, 'square', now, 0.09, 0.14, this.sfxGain);
  };

  AudioEngine.prototype.playCash = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(1200, 'triangle', now, 0.14, 0.22, this.sfxGain);
    this._playTone(1850, 'sine', now + 0.07, 0.32, 0.24, this.sfxGain);
    this._playTone(2480, 'sine', now + 0.12, 0.36, 0.16, this.sfxGain);
  };

  AudioEngine.prototype.playRestock = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(180, 'triangle', now, 0.11, 0.24, this.sfxGain);
    this._playTone(420, 'sine', now + 0.05, 0.14, 0.16, this.sfxGain);
  };

  AudioEngine.prototype.playClean = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(560, 'sine', now, 0.16, 0.14, this.sfxGain);
    this._playTone(760, 'sine', now + 0.1, 0.18, 0.14, this.sfxGain);
  };

  AudioEngine.prototype.playFootstep = function(isInside) {
    if (!this.initialized || !this.ctx || this.sfxVol <= 0.01) return;
    var now = this.ctx.currentTime;
    var f = isInside ? (145 + Math.random() * 25) : (95 + Math.random() * 20);
    this._playTone(f, 'triangle', now, 0.06, 0.08, this.sfxGain);
  };

  AudioEngine.prototype.playClick = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(720, 'sine', now, 0.055, 0.12, this.sfxGain);
  };

  AudioEngine.prototype.playSuccess = function() {
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    var now = this.ctx.currentTime;
    this._playTone(523.25, 'triangle', now, 0.18, 0.22, this.sfxGain);
    this._playTone(659.25, 'triangle', now + 0.12, 0.18, 0.22, this.sfxGain);
    this._playTone(783.99, 'triangle', now + 0.24, 0.35, 0.25, this.sfxGain);
  };

  global.AudioEngine = AudioEngine;
})(window);
