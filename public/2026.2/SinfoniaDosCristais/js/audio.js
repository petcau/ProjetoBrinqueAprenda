/* Chiptune & Crystalline SFX: rich WebAudio synthesis for crystals, fire opal, equations, and UI. */
(() => {
 let ctx, bus, masterBus, noiseBuf, volume = 0.5, musicVolume = 0.5, enabled = true, masterMuted = false, lastClink = -1, lastPulse = -1;
 let sustainedDuckActive = false, sustainedDuckFactor = 0.35, transientDuckFactor = 1.0, transientDuckTimer = null;

 function ensure(silent = false) {
  if (!ctx) {
   const C = window.AudioContext || window.webkitAudioContext;
   if (!C) return null;
   try {
    ctx = new C();
    masterBus = ctx.createGain();
    masterBus.gain.value = masterMuted ? 0 : 1;
    bus = ctx.createGain();
    bus.gain.value = enabled ? volume : 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    bus.connect(masterBus);
    masterBus.connect(limiter).connect(ctx.destination);

    // Pre-build white noise buffer for crystal shatters and Fire Opal crackling
    const sr = ctx.sampleRate || 44100;
    noiseBuf = ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
     data[i] = Math.random() * 2 - 1;
    }
   } catch {
    return null;
   }
  }
  if (!silent && ctx.state === 'suspended') {
   ctx.resume().catch(() => {});
  }
  return ctx;
 }

 function tone(f, t, d, type = 'triangle', v = 0.11, end = f) {
  if (!enabled || !ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(24, f), t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(24, end), t + d);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, v), t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  osc.connect(gain).connect(bus);
  osc.start(t);
  osc.stop(t + d + 0.015);
  osc.onended = () => {
   osc.disconnect();
   gain.disconnect();
  };
 }

 function noiseBurst(t, d, filterFreq = 1800, filterType = 'bandpass', q = 2.0, v = 0.12, endFreq = filterFreq) {
  if (!enabled || !ctx || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, t);
  filter.frequency.setValueAtTime(Math.max(60, filterFreq), t);
  if (endFreq !== filterFreq) {
   filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), t + d);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, v), t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.connect(filter).connect(gain).connect(bus);
  src.start(t);
  src.stop(t + d + 0.015);
  src.onended = () => {
   src.disconnect();
   filter.disconnect();
   gain.disconnect();
  };
 }

 function cue(notes, delay = 0.055, type = 'triangle', v = 0.10, dur = 0.16) {
  if (!enabled || !ensure()) return;
  const t = ctx.currentTime;
  notes.forEach((f, i) => tone(f, t + i * delay, dur, type, v));
 }

 const VOICE_PROFILES = {
  protagonist_male:   { baseFreq: 330, type: 'square',   harmType: 'triangle', harmRatio: 1.5,  pitchSpan: 55, dur: 0.042, gain: 0.055 },
  protagonist_female: { baseFreq: 455, type: 'triangle', harmType: 'sine',     harmRatio: 2.0,  pitchSpan: 70, dur: 0.042, gain: 0.065 },
  ordem:              { baseFreq: 585, type: 'sine',     harmType: 'triangle', harmRatio: 2.0,  pitchSpan: 85, dur: 0.048, gain: 0.065 },
  araci:              { baseFreq: 410, type: 'triangle', harmType: 'sine',     harmRatio: 1.5,  pitchSpan: 60, dur: 0.045, gain: 0.060 },
  irece:              { baseFreq: 515, type: 'sine',     harmType: 'triangle', harmRatio: 1.25, pitchSpan: 65, dur: 0.046, gain: 0.060 },
  jurema:             { baseFreq: 370, type: 'sawtooth', harmType: 'triangle', harmRatio: 1.5,  pitchSpan: 50, dur: 0.044, gain: 0.048 },
  mystery:            { baseFreq: 245, type: 'sine',     harmType: 'triangle', harmRatio: 0.5,  pitchSpan: 30, dur: 0.055, gain: 0.065 }
 };

 function resolveVoiceProfileKey(speakerOrPortrait) {
  const raw = String(speakerOrPortrait || '').trim().toLowerCase();
  const gender = (typeof window !== 'undefined' && window.TruePixelEngine?.playerProfile?.gender) || 'male';
  if (raw === 'portrait_protagonist_female' || raw === 'protagonist_female') return 'protagonist_female';
  if (raw === 'portrait_protagonist_male' || raw === 'protagonist_male') return 'protagonist_male';
  if (raw === 'portrait_protagonist' || raw === 'protagonista' || raw === 'protagonist') {
   return gender === 'female' ? 'protagonist_female' : 'protagonist_male';
  }
  if (raw.includes('ordem') || raw.includes('fada')) return 'ordem';
  if (raw.includes('araci')) return 'araci';
  if (raw.includes('irece') || raw.includes('irecê')) return 'irece';
  if (raw.includes('jurema')) return 'jurema';
  if (raw.includes('misteriosa') || raw.includes('mystery') || raw.includes('silhouette')) return 'mystery';
  const pName = (typeof window !== 'undefined' && window.TruePixelEngine?.getPlayerName?.()) || '';
  if (pName && raw === pName.toLowerCase()) {
   return gender === 'female' ? 'protagonist_female' : 'protagonist_male';
  }
  return gender === 'female' && !raw ? 'protagonist_female' : 'protagonist_male';
 }

 function playVoiceBlip(speakerOrKey = 'protagonist_male', char = 'a', charIndex = 0) {
  const hud = (typeof window !== 'undefined') ? window.TruePixelEngine?.GameHUD : null;
  if (hud && (hud.muted || hud.sfxVol <= 0)) return null;
  if (!enabled || volume <= 0) return null;

  const profileKey = resolveVoiceProfileKey(speakerOrKey);
  const profile = VOICE_PROFILES[profileKey] || VOICE_PROFILES.protagonist_male;
  const code = String(char || 'a').charCodeAt(0) || 97;
  const semitoneOffsets = [0, 2, 4, 7, 9, -2, 5, 11];
  const semi = semitoneOffsets[(code + (Number(charIndex) || 0)) & 7];
  const freq = Math.round(profile.baseFreq * Math.pow(2, semi / 24) + ((code % 5) - 2) * (profile.pitchSpan * 0.08));

  const blip = { profileKey, freq, type: profile.type, char: String(char || ''), charIndex: Number(charIndex) || 0 };
  if (typeof window !== 'undefined' && window.CrystalAudio) {
   window.CrystalAudio._lastVoiceBlip = blip;
  }

  const ac = ensure();
  if (ac && bus) {
   const t = ac.currentTime;
   tone(freq, t, profile.dur, profile.type, profile.gain, freq * 1.04);
   if (profile.harmType && profile.harmRatio) {
    tone(freq * profile.harmRatio, t + 0.004, profile.dur * 0.72, profile.harmType, profile.gain * 0.35, freq * profile.harmRatio);
   }
  }
  return blip;
 }

 window.CrystalAudio = {
  unlock: ensure,
  hover() {
   if (!enabled || !ctx || ctx.state === 'suspended') return;
   const t = ctx.currentTime;
   tone(1046.5, t, 0.045, 'triangle', 0.07, 1318.5);
   tone(2093, t + 0.008, 0.035, 'sine', 0.04, 2637);
  },
  click() {
   cue([587.3, 880], 0.038, 'triangle', 0.11, 0.11);
  },
  start() {
   cue([261.6, 392, 523.3, 784, 1046.5], 0.075, 'triangle', 0.12, 0.2);
  },
  grab() {
   cue([659.3, 987.8], 0.028, 'triangle', 0.10, 0.11);
  },
  drop() {
   cue([987.8, 659.3], 0.028, 'triangle', 0.09, 0.11);
  },

  // 1. SONS DO TUTORIAL PAGINADO
  tutorialOpen() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    tone(f, t + i * 0.048, 0.18, 'triangle', 0.11);
    tone(f * 2, t + i * 0.048 + 0.01, 0.12, 'sine', 0.05);
   });
  },
  tutorialAdvance() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(659.25, t, 0.09, 'triangle', 0.11, 783.99);
   tone(987.77, t + 0.04, 0.13, 'triangle', 0.12, 1318.5);
   tone(1975.5, t + 0.05, 0.09, 'sine', 0.06);
  },
  tutorialClose() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
    tone(f, t + i * 0.04, 0.2, 'triangle', 0.11);
   });
  },

  // 2. SONS DE QUARTZO BRANCO E QUARTZO ROSA (PEGAR, SOLTAR E FUSÃO HARMÔNICA)
  quartzGrab() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(783.99, t, 0.09, 'triangle', 0.11, 1046.5);
   tone(1567.98, t + 0.02, 0.11, 'sine', 0.08, 2093);
  },
  quartzDrop() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(1046.5, t, 0.08, 'triangle', 0.10, 783.99);
   tone(1567.98, t + 0.015, 0.07, 'sine', 0.06, 1174.7);
  },
  roseGrab() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(659.25, t, 0.10, 'triangle', 0.11, 880);
   tone(1318.5, t + 0.02, 0.12, 'sine', 0.08, 1760);
   tone(1975.5, t + 0.035, 0.09, 'sine', 0.05);
  },
  roseDrop() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(880, t, 0.08, 'triangle', 0.10, 659.25);
   tone(1318.5, t + 0.015, 0.08, 'sine', 0.06, 987.77);
  },
  quartzMerge() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   // Acorde cristalino brilhante de fusão (Quartzo Branco)
   [523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
    tone(f, t + i * 0.032, 0.24, 'triangle', 0.12);
    tone(f * 1.5, t + i * 0.032 + 0.01, 0.16, 'sine', 0.06);
   });
   noiseBurst(t, 0.06, 3800, 'bandpass', 4.0, 0.07, 5200);
  },
  roseMerge() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   // Acorde lírico rosado de fusão (Quartzo Rosa)
   [440, 659.25, 880, 1108.73, 1760].forEach((f, i) => {
    tone(f, t + i * 0.032, 0.25, 'triangle', 0.12);
    tone(f * 2, t + i * 0.032 + 0.01, 0.15, 'sine', 0.06);
   });
   noiseBurst(t, 0.06, 3200, 'bandpass', 4.0, 0.07, 4600);
  },

  // 3. SONS DA OPALA DE FOGO (PEGAR, SOLTAR, CREPITAR E SUBTRAIR)
  opalGrab() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.11, 520, 'bandpass', 1.8, 0.13, 1400);
   tone(220, t, 0.10, 'sawtooth', 0.08, 392);
   tone(440, t + 0.02, 0.08, 'triangle', 0.07, 659.25);
  },
  opalDrop() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.09, 950, 'bandpass', 2.0, 0.11, 340);
   tone(349.23, t, 0.09, 'sawtooth', 0.07, 196);
  },
  opalPulse() {
   if (!enabled || !ensure()) return;
   if (ctx.currentTime - lastPulse < 0.11) return;
   lastPulse = ctx.currentTime;
   const t = ctx.currentTime;
   // Crepitar de brasa/fogo enquanto a Opala de Fogo treme próxima ao cristal
   noiseBurst(t, 0.065, 1100 + Math.random() * 700, 'bandpass', 2.6, 0.11, 620);
   tone(180 + Math.random() * 55, t, 0.055, 'sawtooth', 0.06, 130);
  },
  opalSubtract() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   // Combustão ígnea + estalo de brasa + redução cristalina de 1 unidade
   noiseBurst(t, 0.16, 1600, 'bandpass', 1.6, 0.16, 420);
   noiseBurst(t + 0.03, 0.09, 3400, 'highpass', 1.2, 0.10, 1800);
   tone(587.33, t, 0.11, 'sawtooth', 0.09, 293.66);
   tone(1174.66, t + 0.015, 0.12, 'triangle', 0.11, 587.33);
   tone(1760, t + 0.04, 0.09, 'sine', 0.07, 880);
  },

  // 4. SONS DA EQUAÇÃO CRISTALINA (EXPANDIR, FECHAR, ENCAIXAR, RETIRAR, ATRAÇÃO MAGNÉTICA E QUEBRA)
  equationExpand() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(329.63, t, 0.18, 'sine', 0.11, 659.25);
   tone(493.88, t + 0.03, 0.18, 'triangle', 0.10, 987.77);
   tone(1318.5, t + 0.07, 0.14, 'sine', 0.08, 1567.98);
  },
  equationCollapse() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(659.25, t, 0.16, 'sine', 0.11, 329.63);
   tone(987.77, t + 0.025, 0.16, 'triangle', 0.10, 493.88);
  },
  equationInsert() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(523.25, t, 0.09, 'triangle', 0.11, 783.99);
   tone(1046.5, t + 0.04, 0.14, 'sine', 0.11, 1318.5);
  },
  equationRemove() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(987.77, t, 0.08, 'triangle', 0.10, 659.25);
   tone(659.25, t + 0.04, 0.11, 'sine', 0.09, 440);
  },
  equationMagnetic() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   // Crescendo magnético (0..0.50s) seguido do impacto energético em t + 0.50s
   tone(220, t, 0.50, 'sine', 0.11, 880);
   tone(330, t + 0.03, 0.47, 'triangle', 0.09, 1318.5);
   for (let i = 0; i < 5; i++) {
    tone(523.25 + i * 150, t + i * 0.09, 0.08, 'sine', 0.08, 659.25 + i * 190);
   }
   // Pulso elétrico de choque na colisão (0.50s)
   noiseBurst(t + 0.50, 0.20, 3200, 'bandpass', 2.4, 0.16, 900);
   tone(1567.98, t + 0.50, 0.22, 'square', 0.10, 523.25);
   tone(1046.5, t + 0.52, 0.24, 'triangle', 0.12, 2093);
  },
  equationShatter() {
   if (!enabled || !ensure()) return;
   this.shatter();
   const t = ctx.currentTime;
   tone(196, t, 0.26, 'triangle', 0.14, 78);
   [1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => {
    tone(f, t + 0.05 + i * 0.04, 0.22, 'triangle', 0.12);
   });
  },

  // 5. SOM NÍTIDO DE ESTILHAÇAR / QUEBRAR CRISTAIS (PURO + SOMBRIO OU CRISTAL ENORME DO TETO)
  shatter() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   // Impacto vítreo + explosão de estilhaços cristalinos em cascata
   noiseBurst(t, 0.19, 2800, 'bandpass', 1.4, 0.18, 950);
   noiseBurst(t + 0.015, 0.14, 5200, 'highpass', 1.8, 0.14, 2400);
   tone(310, t, 0.15, 'triangle', 0.13, 95);
   [1174.66, 1567.98, 2093, 2637, 1760, 1396.9, 2349.3].forEach((f, i) => {
    const dt = i * 0.034;
    tone(f, t + dt, 0.14, 'triangle', 0.12, f * 0.62);
    tone(f * 1.5, t + dt + 0.008, 0.09, 'sine', 0.07, f * 0.9);
   });
  },
  ceilingShatter() {
   if (!enabled || !ensure()) return;
   this.shatter();
   const t = ctx.currentTime;
   noiseBurst(t + 0.06, 0.32, 1600, 'bandpass', 1.1, 0.20, 420);
   tone(146.83, t, 0.38, 'sawtooth', 0.14, 55);
   [2637, 2349.3, 2093, 1760, 1567.98, 1318.5].forEach((f, i) => {
    tone(f, t + 0.12 + i * 0.05, 0.22, 'triangle', 0.12, f * 0.5);
   });
  },

  // 6. EFEITOS ESPECIAIS DO MUNDO DA CAATINGA (FORMAS GEOMÉTRICAS ELÉTRICAS, TESSELAÇÃO E SHELL GAME)
  electricHum() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(120, t, 0.18, 'sawtooth', 0.04, 180);
   tone(240, t + 0.02, 0.16, 'triangle', 0.035, 360);
  },
  electricReject() {
   // Estalo elétrico seco e grave ('bzzz-thump' / 'bzzz-clack') ao rejeitar entrada na barreira elétrica
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.12, 1850, 'bandpass', 2.6, 0.17, 420);
   tone(165, t, 0.14, 'sawtooth', 0.15, 62);
   tone(98, t + 0.03, 0.18, 'square', 0.13, 48);
   tone(1320, t + 0.01, 0.05, 'sawtooth', 0.08, 310);
  },
  shapeMaterialize() {
   // Acoplamento / síntese de forma: tremor sub-grave + clique cristalino facetado
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(82.41, t, 0.22, 'sine', 0.15, 55);
   noiseBurst(t + 0.02, 0.06, 3200, 'bandpass', 3.2, 0.11, 1800);
   [587.33, 880, 1174.66, 1760].forEach((f, i) => {
    tone(f, t + 0.025 + i * 0.028, 0.15, 'triangle', 0.11, f * 1.04);
   });
  },
  shapeSnap() {
   this.shapeMaterialize();
  },
  shapeBanner() {
   // Jingle triunfante de 3 notas em marimba de quartzo ao exibir o banner flutuante ('QUADRADO!', 'PENTÁGONO!', etc.)
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   [523.25, 659.25, 1046.5].forEach((f, i) => {
    const dt = i * 0.075;
    tone(f, t + dt, 0.22, 'triangle', 0.13, f * 0.99);
    tone(f * 2, t + dt + 0.008, 0.12, 'sine', 0.06, f * 1.98);
   });
  },
  sandSlide() {
   // Deslize arenoso ('shhh-shhh') + batida oca de argila ao mover os copos de arenito no Shell Game
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.16, 1400, 'bandpass', 1.5, 0.09, 680);
   tone(196, t + 0.11, 0.08, 'sine', 0.08, 110);
  },
  cupStop() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(175, t, 0.09, 'triangle', 0.11, 92);
   noiseBurst(t, 0.05, 900, 'lowpass', 1.2, 0.08, 400);
  },
  shellHit() {
   // Jingle harmônico ascendente ao encontrar a Opala de Fogo Primordial sob o copo de arenito
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
    const dt = i * 0.065;
    tone(f, t + dt, 0.2, 'triangle', 0.13, f * 1.02);
    tone(f * 1.5, t + dt + 0.01, 0.12, 'sine', 0.06);
   });
  },
  shellMiss() {
   // Nuvem inofensiva de poeira ao levantar um copo vazio (sem penalidade)
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.18, 950, 'bandpass', 1.1, 0.11, 380);
   tone(293.66, t, 0.14, 'triangle', 0.08, 220);
  },

  // 7. CORTE CRISTALINO ('FRUIT NINJA' DA FLORESTA) E COMBOS
  crystalSlice() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.07, 5200, 'highpass', 2.2, 0.16, 2600);
   tone(880, t, 0.11, 'triangle', 0.15, 1760);
   tone(1320, t + 0.015, 0.08, 'sine', 0.12, 2640);
  },
  comboChime(count = 2) {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   const mult = Math.min(2.2, 1 + (count - 2) * 0.22);
   const base = 523.25 * mult;
   const notes = [base, base * 1.25, base * 1.5, base * 2.0];
   notes.slice(0, Math.min(4, count + 1)).forEach((f, i) => {
    tone(f, t + i * 0.038, 0.20, 'triangle', 0.14, f * 1.04);
    tone(f * 2, t + i * 0.038 + 0.008, 0.11, 'sine', 0.07);
   });
  },
  shadowStrike() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.22, 850, 'bandpass', 1.8, 0.22, 160);
   tone(110, t, 0.24, 'sawtooth', 0.18, 48);
   tone(73.42, t + 0.03, 0.28, 'square', 0.15, 36);
  },
  playRiverNote(noteIdx = 0) {
   if (!enabled || !ensure()) return;
   this.duckBgmTransient(0.24, 620);
   const freqs = [523.25, 587.33, 659.25, 783.99, 880.00];
   const f = freqs[Math.max(0, Math.min(freqs.length - 1, noteIdx))] || 523.25;
   const t = ctx.currentTime;
   tone(f, t, 0.45, 'sine', 0.18);
   tone(f * 2.0, t + 0.003, 0.32, 'triangle', 0.10);
   tone(f * 2.756, t + 0.002, 0.22, 'sine', 0.06);
  },
  fractionPinkGlow() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(783.99, t, 0.24, 'triangle', 0.12, 1046.5);
   tone(1174.66, t + 0.03, 0.26, 'sine', 0.09, 1318.5);
  },
  fractionDivide() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   cue([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.045, 'triangle', 0.13, 0.32);
   noiseBurst(t, 0.24, 2400, 'bandpass', 2.5, 0.11, 800);
  },
  errorFairy() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(349.23, t, 0.24, 'triangle', 0.11, 311.13);
   tone(277.18, t + 0.05, 0.30, 'sawtooth', 0.07, 246.94);
   noiseBurst(t, 0.14, 600, 'lowpass', 1.0, 0.05);
  },

  setEnabled(v) {
   enabled = Boolean(v);
   if (bus && ctx) bus.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.02);
  },
  setVolume(v) {
   const num = Number(v);
   volume = Math.max(0, Math.min(1, Number.isFinite(num) ? num : 0.5));
   if (volume > 0) enabled = true;
   if (bus && ctx) bus.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.02);
  },
  clink() {
   if (!enabled || !ensure() || ctx.currentTime - lastClink < 0.065) return;
   lastClink = ctx.currentTime;
   tone(1568, ctx.currentTime, 0.075, 'square', 0.07, 1175);
   tone(3136, ctx.currentTime, 0.11, 'triangle', 0.09);
  },
  launch() {
   if (!enabled || !ensure()) return;
   tone(180, ctx.currentTime, 0.16, 'triangle', 0.11, 800);
  },
  splash() {
   if (!enabled || !ensure()) return;
   [950, 1430, 620, 390].forEach((f, i) => tone(f, ctx.currentTime + i * 0.025, 0.12, 'triangle', 0.09, 100));
  },
  reward(n = 3) {
   cue([261.6, 329.6, 392, 523.3, 659.3].slice(0, Math.max(2, n + 1)), 0.06, 'triangle', 0.11, 0.18);
  },
  victoryFanfare() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
   notes.forEach((f, i) => {
    const st = t + i * 0.068;
    const dur = i === notes.length - 1 ? 0.42 : 0.22;
    tone(f, st, dur, 'triangle', 0.13);
    tone(f * 2, st + 0.006, dur * 0.65, 'sine', 0.06);
   });
  },
  worldFinaleFanfare() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   const arp = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
   arp.forEach((f, i) => {
    const st = t + i * 0.065;
    const dur = i >= arp.length - 2 ? 0.52 : 0.24;
    tone(f, st, dur, 'triangle', 0.13);
    tone(f * 2, st + 0.008, dur * 0.7, 'sine', 0.065);
   });
   // Acorde cristalino sustentado no clímax
   [523.25, 783.99, 1046.5].forEach((f) => {
    tone(f, t + 0.44, 0.58, 'sine', 0.075);
   });
  },
  starChime(index = 1) {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   const idx = Math.max(1, Math.min(3, Number(index) || 1));
   const baseFreqs = [783.99, 987.77, 1174.66]; // G5, B5, D6
   const f = baseFreqs[idx - 1];
   tone(f, t, 0.26, 'triangle', 0.14, f * 1.01);
   tone(f * 2, t + 0.005, 0.20, 'sine', 0.08);
   if (idx === 3) {
    // Brilho extra na 3ª estrela (oitava triunfal G6)
    tone(1567.98, t + 0.055, 0.36, 'triangle', 0.13);
    tone(2093.0, t + 0.085, 0.30, 'sine', 0.07);
   }
  },
  error() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   tone(233.08, t, 0.11, 'sawtooth', 0.11, 174.61);
   tone(174.61, t + 0.07, 0.15, 'sawtooth', 0.11, 130.81);
  },
  shadowBlocked() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   noiseBurst(t, 0.14, 420, 'lowpass', 1.4, 0.12, 160);
   tone(110, t, 0.14, 'triangle', 0.14, 55);
   tone(82.41, t + 0.03, 0.18, 'sawtooth', 0.09, 46);
  },
  gameOver() {
   if (!enabled || !ensure()) return;
   const t = ctx.currentTime;
   [392.0, 349.23, 311.13, 261.63].forEach((f, i) => {
    tone(f, t + i * 0.11, 0.24, 'triangle', 0.12, f * 0.94);
    tone(f * 0.5, t + i * 0.11, 0.26, 'sawtooth', 0.06, f * 0.47);
   });
  },
  finale() {
   cue([261.6, 329.6, 392, 523.3, 659.3, 784], 0.1, 'triangle', 0.12, 0.22);
  },
  _lastBrinqueIntro: null,
  brinqueIntro() {
   const hud = (typeof window !== 'undefined') ? window.TruePixelEngine?.GameHUD : null;
   if ((hud && (hud.muted || hud.sfxVol <= 0)) || !enabled || volume <= 0) return false;
   const entry = { calledAt: Date.now(), played: false };
   this._lastBrinqueIntro = entry;
   const ac = ensure();
   if (!ac) return false;

   let playedThisCall = false;
   const playScheduledJingle = () => {
    if (playedThisCall || !enabled || volume <= 0) return;
    playedThisCall = true;
    const t = ac.currentTime || 0;
    const hops = [
     { delay: 0.06, popStart: 310, popEnd: 620, freq: 523.25 },
     { delay: 0.20, popStart: 390, popEnd: 780, freq: 659.25 },
     { delay: 0.34, popStart: 460, popEnd: 920, freq: 783.99 }
    ];
    hops.forEach((h) => {
     const ht = t + h.delay;
     tone(h.popStart, ht, 0.065, 'sine', 0.075, h.popEnd);
     tone(h.freq, ht + 0.012, 0.20, 'triangle', 0.12, h.freq * 1.01);
     tone(h.freq * 2, ht + 0.016, 0.16, 'sine', 0.06, h.freq * 2);
    });
    tone(880.0, t + 0.52, 0.13, 'triangle', 0.11, 885);
    tone(1760.0, t + 0.524, 0.10, 'sine', 0.05);
    tone(783.99, t + 0.62, 0.13, 'triangle', 0.11, 788);
    tone(1567.98, t + 0.624, 0.10, 'sine', 0.05);

    [523.25, 659.25, 783.99, 1046.5, 1174.66].forEach((f, i) => {
     const nt = t + 0.74 + i * 0.018;
     tone(f, nt, 0.30, 'triangle', 0.10);
     tone(f * 2, nt + 0.006, 0.22, 'sine', 0.045);
    });
    tone(1567.98, t + 0.84, 0.24, 'sine', 0.065);
    tone(2093.0, t + 0.92, 0.24, 'sine', 0.065);
    entry.played = true;
   };

   if (ac.state === 'suspended' && typeof ac.resume === 'function') {
    ac.resume().then(() => {
     if (typeof window !== 'undefined' && window.CrystalOnboarding && !window.CrystalOnboarding.brinqueSplashActive) return;
     playScheduledJingle();
    }).catch(() => {});
    return true;
   }
   playScheduledJingle();
   return true;
  },
  brinqueChime() {
   const hud = (typeof window !== 'undefined') ? window.TruePixelEngine?.GameHUD : null;
   if ((hud && (hud.muted || hud.sfxVol <= 0)) || !enabled || volume <= 0) return false;
   const ac = ensure();
   if (!ac) return false;
   const t = ac.currentTime || 0;
   tone(440, t, 0.05, 'sine', 0.07, 880);
   [523.25, 659.25, 1046.5].forEach((f, i) => {
    tone(f, t + i * 0.045, 0.20, 'triangle', 0.11);
    tone(f * 2, t + i * 0.045 + 0.005, 0.14, 'sine', 0.05);
   });
   this._lastBrinqueIntro = {
    ...(this._lastBrinqueIntro || { calledAt: Date.now() }),
    played: true,
    chime: true
   };
   return true;
  },
  stopAllMusic(except = null) {
   const worlds = (typeof window !== 'undefined') ? window.TruePixelWorlds : null;
   const keepingWorldsTrack = Boolean(worlds && (except === worlds.musicAudio || except === worlds.regularAudio) && worlds.riverMelody);
   if (!keepingWorldsTrack) {
    sustainedDuckActive = false;
    transientDuckFactor = 1.0;
    if (transientDuckTimer) {
     clearTimeout(transientDuckTimer);
     transientDuckTimer = null;
    }
   }
   if (menuTrack && menuTrack !== except) {
    clearFadeTimer(menuTrack);
    try { menuTrack.pause(); menuTrack.currentTime = 0; } catch (_) {}
   }
   if (typeof window !== 'undefined') {
    const cave = window.CaveChapter1;
    if (cave?.musicAudio && cave.musicAudio !== except) {
     clearFadeTimer(cave.musicAudio);
     try { cave.musicAudio.pause(); } catch (_) {}
    }
    if (cave?.regularAudio && cave.regularAudio !== except) {
     clearFadeTimer(cave.regularAudio);
     try { cave.regularAudio.pause(); } catch (_) {}
    }
    if (worlds?.regularAudio && worlds.regularAudio !== except) {
     clearFadeTimer(worlds.regularAudio);
     try { worlds.regularAudio.pause(); } catch (_) {}
    }
    if (worlds?.musicAudio && worlds.musicAudio !== except) {
     clearFadeTimer(worlds.musicAudio);
     try { worlds.musicAudio.pause(); } catch (_) {}
    }
    if (window.FinalPhaseMusic && except !== window.FinalPhaseMusic) {
     try { window.FinalPhaseMusic.stop(); } catch (_) {}
    }
   }
  },
  getContext(silent = false) {
   return ensure(silent);
  },
  getMasterBus(silent = false) {
   ensure(silent);
   return masterBus || null;
  },
  getSfxBus(silent = false) {
   ensure(silent);
   return bus || null;
  },
  setMasterMuted(m) {
   masterMuted = Boolean(m);
   if (masterBus && ctx) {
    const target = masterMuted ? 0 : 1;
    if (typeof masterBus.gain.setTargetAtTime === 'function') {
     masterBus.gain.setTargetAtTime(target, ctx.currentTime || 0, 0.015);
    } else {
     masterBus.gain.value = target;
    }
   }
  },
  setMusicVolume(v) {
   const num = Number(v);
   musicVolume = Math.max(0, Math.min(1, Number.isFinite(num) ? (num > 1 ? num / 100 : num) : 0.5));
   if (typeof window !== 'undefined') {
    window.FinalPhaseMusic?.syncVolume?.();
   }
  },
  getMusicVolume() {
   return musicVolume;
  },
  getBgmDuckFactor() {
   return getBgmDuckFactor();
  },
  setBgmDucking(active, factor = 0.35) {
   sustainedDuckActive = Boolean(active);
   const num = Number(factor);
   sustainedDuckFactor = Math.max(0.05, Math.min(1, Number.isFinite(num) ? num : 0.35));
   if (!sustainedDuckActive && transientDuckTimer) {
    clearTimeout(transientDuckTimer);
    transientDuckTimer = null;
    transientDuckFactor = 1.0;
   }
   applyBgmDucking();
  },
  duckBgmTransient(factor = 0.24, holdMs = 620) {
   const num = Number(factor);
   transientDuckFactor = Math.max(0.05, Math.min(1, Number.isFinite(num) ? num : 0.24));
   applyBgmDucking();
   if (transientDuckTimer) {
    clearTimeout(transientDuckTimer);
    transientDuckTimer = null;
   }
   const ms = Math.max(80, Number(holdMs) || 620);
   transientDuckTimer = setTimeout(() => {
    transientDuckTimer = null;
    transientDuckFactor = 1.0;
    applyBgmDucking();
   }, ms);
   if (transientDuckTimer && typeof transientDuckTimer.unref === 'function') {
    transientDuckTimer.unref();
   }
  },
  VOICE_PROFILES,
  _lastVoiceBlip: null,
  playVoiceBlip,
  resolveVoiceProfileKey,
  fadeInTrack,
  setupSeamlessLoop,
  checkSeamlessLoop,
  acquireCachedAudio,
  get enabled() {
   return enabled;
  },
  getVolume() {
   return volume;
  },
  isMuted() {
   return !enabled || volume <= 0;
  }
 };

 function clearFadeTimer(audioEl) {
  if (audioEl && audioEl._fadeTimer) {
   clearInterval(audioEl._fadeTimer);
   audioEl._fadeTimer = null;
  }
  if (audioEl) {
   audioEl._fadingIn = false;
  }
 }

 function getRawEffectiveMusicVol() {
  if (typeof window !== 'undefined' && window.TruePixelEngine?.GameHUD) {
   const hud = window.TruePixelEngine.GameHUD;
   if (hud.muted) return 0;
   const v = Number(hud.musicVol);
   if (Number.isFinite(v)) return Math.max(0, Math.min(1, v > 1 ? v / 100 : v));
  }
  return menuVol;
 }

 function getBgmDuckFactor() {
  return Math.min(sustainedDuckActive ? sustainedDuckFactor : 1.0, transientDuckFactor);
 }

 function getEffectiveMusicVol() {
  return getRawEffectiveMusicVol() * getBgmDuckFactor();
 }

 function applyBgmDucking() {
  const rawVol = getRawEffectiveMusicVol();
  const duckedVol = rawVol * getBgmDuckFactor();
  if (typeof window !== 'undefined') {
   const worlds = window.TruePixelWorlds;
   for (const track of [worlds?.musicAudio, worlds?.regularAudio]) {
    if (!track) continue;
    track._fadeTargetVol = duckedVol;
    if (!track.muted && !track._loopFadingOut) {
     track.volume = rawVol <= 0 ? 0 : duckedVol;
    }
   }
   window.FinalPhaseMusic?.syncVolume?.();
  }
 }

 function fadeInTrack(audioEl, targetVol = 0.5, durationMs = 650, startOffset = 0) {
  if (!audioEl) return;
  const numTarget = Math.max(0, Math.min(1, Number.isFinite(Number(targetVol)) ? Number(targetVol) : 0.5));
  if (startOffset > 0 && (!Number.isFinite(audioEl.currentTime) || audioEl.currentTime < startOffset * 0.8)) {
   try { audioEl.currentTime = startOffset; } catch (_) {}
   audioEl._startOffset = startOffset;
  }
  clearFadeTimer(audioEl);
  audioEl._fadeTargetVol = numTarget;
  audioEl._loopFadingOut = false;
  const hudMuted = (typeof window !== 'undefined') ? Boolean(window.TruePixelEngine?.GameHUD?.muted) : false;
  if (numTarget <= 0 || audioEl.muted || hudMuted) {
   audioEl.volume = 0;
   return;
  }
  const steps = 10;
  const stepMs = Math.max(16, Math.round((durationMs || 650) / steps));
  let step = 1;
  const startVol = Math.min(numTarget, Math.max(0.02, Math.round(numTarget * 0.12 * 1000) / 1000));
  audioEl.volume = startVol;
  audioEl._fadingIn = true;
  const timer = setInterval(() => {
   const hud = (typeof window !== 'undefined') ? window.TruePixelEngine?.GameHUD : null;
   if (!audioEl || audioEl.paused || audioEl.muted || hud?.muted) {
    clearFadeTimer(audioEl);
    if (audioEl && (audioEl.muted || hud?.muted)) audioEl.volume = 0;
    return;
   }
   step++;
   const curTarget = Number.isFinite(audioEl._fadeTargetVol) ? audioEl._fadeTargetVol : numTarget;
   if (step >= steps) {
    audioEl.volume = curTarget;
    clearFadeTimer(audioEl);
   } else {
    const ratio = step / steps;
    audioEl.volume = Math.min(curTarget, startVol + (curTarget - startVol) * ratio);
   }
  }, stepMs);
  if (timer && typeof timer.unref === 'function') timer.unref();
  audioEl._fadeTimer = timer;
 }

 function checkSeamlessLoop(audioEl) {
  if (!audioEl || !audioEl._seamlessLoopConfig) return false;
  const { loopStart, loopEndOffset, fadeMs } = audioEl._seamlessLoopConfig;
  const dur = Number(audioEl.duration);
  if (!Number.isFinite(dur) || dur <= loopStart + loopEndOffset + 1.0) return false;
  const loopPoint = dur - loopEndOffset;
  const cur = Number(audioEl.currentTime) || 0;
  const fadeOutWindow = 0.35;
  const targetVol = Number.isFinite(audioEl._fadeTargetVol) ? audioEl._fadeTargetVol : getEffectiveMusicVol();

  if (cur >= loopPoint) {
   try { audioEl.currentTime = loopStart; } catch (_) {}
   audioEl._loopFadingOut = false;
   if (!audioEl.muted && targetVol > 0) {
    fadeInTrack(audioEl, targetVol, fadeMs || 260, 0);
   }
   if (audioEl.paused && typeof audioEl.play === 'function') {
    try { audioEl.play().catch(() => {}); } catch (_) {}
   }
   return true;
  }

  if (cur >= loopPoint - fadeOutWindow && !audioEl._fadingIn && targetVol > 0 && !audioEl.muted) {
   const remainRatio = Math.max(0.15, Math.min(1, (loopPoint - cur) / fadeOutWindow));
   audioEl._loopFadingOut = true;
   audioEl.volume = Math.max(0.01, Math.min(targetVol, targetVol * remainRatio));
  }
  return false;
 }

 function setupSeamlessLoop(audioEl, opts = {}) {
  if (!audioEl) return;
  audioEl._seamlessLoopConfig = {
   loopStart: opts.loopStart !== undefined ? Number(opts.loopStart) : 0.25,
   loopEndOffset: opts.loopEndOffset !== undefined ? Number(opts.loopEndOffset) : 0.48,
   fadeMs: opts.fadeMs !== undefined ? Number(opts.fadeMs) : 280
  };
  audioEl.loop = true;
  if (!audioEl._seamlessBound && typeof audioEl.addEventListener === 'function') {
   audioEl._seamlessBound = true;
   audioEl.addEventListener('timeupdate', () => checkSeamlessLoop(audioEl));
   audioEl.addEventListener('ended', () => {
    const cfg = audioEl._seamlessLoopConfig;
    if (!cfg) return;
    try { audioEl.currentTime = cfg.loopStart; } catch (_) {}
    const targetVol = Number.isFinite(audioEl._fadeTargetVol) ? audioEl._fadeTargetVol : getEffectiveMusicVol();
    fadeInTrack(audioEl, targetVol, cfg.fadeMs || 280, 0);
    if (typeof audioEl.play === 'function') {
     try { audioEl.play().catch(() => {}); } catch (_) {}
    }
   });
  }
 }

 const MENU_START_OFFSET = 3.2;

 function sanitizeAudioRelPath(relPath) {
  return String(relPath || '').split('#')[0].split('?')[0].trim();
 }

 function getAssetUrl(relPath) {
  const cleanPath = sanitizeAudioRelPath(relPath);
  try {
   const base = (typeof document !== 'undefined' && (document.querySelector('base')?.href || document.baseURI)) || (typeof location !== 'undefined' ? location.href : '');
   if (base) {
    const u = new URL(cleanPath, base);
    u.search = '';
    u.hash = '';
    return u.href;
   }
  } catch {}
  return cleanPath;
 }

 function acquireCachedAudio(relPath, opts = {}) {
  const cleanPath = sanitizeAudioRelPath(relPath);
  const preloader = typeof window !== 'undefined' ? window.AssetPreloader : null;
  if (preloader && typeof preloader.acquireAudio === 'function') {
   const acquired = preloader.acquireAudio(cleanPath, opts);
   if (acquired) return acquired;
  }
  if (typeof Audio === 'undefined') return null;
  const a = new Audio(getAssetUrl(cleanPath));
  a._src = cleanPath;
  return a;
 }

 function isPreloaderOrBrinqueBlocking() {
  if (typeof window === 'undefined') return false;
  if (window.AssetPreloader?.active && window.CrystalAssetsReady === false) return true;
  if (window.CrystalOnboarding?.waitingForPreloader) return true;
  if (window.CrystalOnboarding?.brinqueSplashActive) return true;
  return false;
 }

 function isCreditsOverlayActive() {
  if (typeof window !== 'undefined' && window.RollingCredits?.active) return true;
  if (typeof document !== 'undefined') {
   const ds = document.body?.dataset;
   if (ds?.creditsActive === 'true' || ds?.screen === 'credits') return true;
  }
  return false;
 }

 function isMenuAudioAllowedScreen() {
  if (isCreditsOverlayActive()) return true;
  if (typeof document === 'undefined' || !document.body?.dataset?.screen) return true;
  return document.body.dataset.screen === 'home';
 }

 const hasAudio = typeof Audio !== 'undefined';
 const menuTrack = hasAudio ? acquireCachedAudio('assets/audio/musica-menu.mp3', { reserveForMenu: true }) : null;
 if (menuTrack) {
  menuTrack.loop = true;
  menuTrack.preload = 'auto';
  menuTrack.setAttribute?.('playsinline', '');
  menuTrack.playsInline = true;
  setupSeamlessLoop(menuTrack, { loopStart: MENU_START_OFFSET, loopEndOffset: 0.6, fadeMs: 320 });
 }
 let menuVol = 0.5;
 if (menuTrack) {
  menuTrack.volume = menuVol;
  menuTrack._fadeTargetVol = menuVol;
 }

 function startMenuTrackWithFade() {
  if (!menuTrack) return Promise.resolve();
  const hud = typeof window !== 'undefined' ? window.TruePixelEngine?.GameHUD : null;
  const targetVol = (hud && (hud.muted || Number(hud.musicVol) <= 0)) ? 0 : menuVol;
  menuTrack.muted = targetVol <= 0;
  fadeInTrack(menuTrack, targetVol, 650, MENU_START_OFFSET);
  if (targetVol <= 0) return Promise.resolve();
  const p = menuTrack.play();
  return p && typeof p.then === 'function' ? p : Promise.resolve();
 }

 let unlockActive = false;
 function setupInteractionUnlock() {
  if (unlockActive || typeof window === 'undefined') return;
  unlockActive = true;
  const events = ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown'];
  const handler = () => {
   ensure();
   if (isPreloaderOrBrinqueBlocking()) {
    return;
   }
   if (isMenuAudioAllowedScreen()) {
    if (menuTrack && menuTrack.paused) {
     window.CrystalAudio?.stopAllMusic?.(menuTrack);
     startMenuTrackWithFade().then(() => { teardown(); }).catch(() => {});
     return;
    }
   } else {
    teardown();
   }
   if (menuTrack && !menuTrack.paused) {
    teardown();
   }
  };
  function teardown() {
   unlockActive = false;
   events.forEach(ev => {
    window.removeEventListener(ev, handler, true);
    document.removeEventListener(ev, handler, true);
   });
  }
  events.forEach(ev => {
   window.addEventListener(ev, handler, { capture: true, passive: true });
   document.addEventListener(ev, handler, { capture: true, passive: true });
  });
 }

 window.CrystalMenuAudio = {
  START_OFFSET: MENU_START_OFFSET,
  get track() { return menuTrack; },
  get playing() { return Boolean(menuTrack && !menuTrack.paused); },
  getVolume() { return menuVol; },
  fadeIn() {
   if (menuTrack) fadeInTrack(menuTrack, menuVol, 650, MENU_START_OFFSET);
  },
  play() {
   if (!isMenuAudioAllowedScreen()) {
    if (menuTrack) {
     clearFadeTimer(menuTrack);
     try { menuTrack.pause(); } catch (_) {}
    }
    return Promise.resolve();
   }
   if (!menuTrack || !menuTrack.paused) return Promise.resolve();
   window.CrystalAudio?.stopAllMusic?.(menuTrack);
   return startMenuTrackWithFade().catch(() => {
    setupInteractionUnlock();
   });
  },
  playForCredits() {
   if (!isCreditsOverlayActive()) return Promise.resolve();
   if (!menuTrack) return Promise.resolve();
   window.CrystalAudio?.stopAllMusic?.(menuTrack);
   try { menuTrack.currentTime = MENU_START_OFFSET; } catch (_) {}
   return startMenuTrackWithFade().catch(() => {
    setupInteractionUnlock();
   });
  },
  pause() {
   if (menuTrack) {
    clearFadeTimer(menuTrack);
    menuTrack.pause();
   }
  },
  stop() {
   if (menuTrack) {
    clearFadeTimer(menuTrack);
    menuTrack.pause();
    menuTrack.currentTime = 0;
   }
  },
  setVolume(v) {
   const num = Number(v);
   menuVol = Math.max(0, Math.min(1, Number.isFinite(num) ? num : 0.5));
   if (menuTrack) {
    menuTrack.muted = menuVol <= 0;
    menuTrack._fadeTargetVol = menuVol;
    if (!menuTrack._fadingIn) {
     menuTrack.volume = menuVol;
    }
    if (menuVol > 0 && menuTrack.paused && isMenuAudioAllowedScreen() && !isPreloaderOrBrinqueBlocking()) {
     startMenuTrackWithFade().catch(() => {});
    }
   }
  },
  autoStart() {
   if (!menuTrack) return;
   if (isPreloaderOrBrinqueBlocking()) return;
   const p = startMenuTrackWithFade();
   if (p && typeof p.catch === 'function') {
    p.catch(() => {
     setupInteractionUnlock();
    });
   }
  }
 };

 if (typeof window !== 'undefined') {
  setupInteractionUnlock();
  // Pre-warm audio graph during idle time to eliminate hover latency
  const prewarm = () => { try { ensure(true); } catch {} };
  if (typeof requestIdleCallback === 'function') {
   requestIdleCallback(prewarm);
  } else {
   setTimeout(prewarm, 100);
  }
  if (document.readyState === 'loading') {
   window.addEventListener('DOMContentLoaded', () => window.CrystalMenuAudio?.autoStart?.());
  } else {
   window.CrystalMenuAudio?.autoStart?.();
  }
 }
})();