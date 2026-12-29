/* ==========================================================================
   SONIC-ZK Binaural 3D Spatial Audio Engine (Web Audio API)
   Dual-Perspective Channel: Bone-Conduction (User) vs Public 1m (Bystander)
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  let ctx = null;
  let masterGain = null;
  let ambienceNode = null;
  let ambienceGain = null;
  let enabled = true;
  let perspective = "user"; // "user" | "bystander"

  function ensureContext() {
    if (!enabled) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function startAmbience() {
    const c = ensureContext();
    if (!c || ambienceNode) return;
    const bufferSize = c.sampleRate * 2;
    const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.8;
    }

    ambienceNode = c.createBufferSource();
    ambienceNode.buffer = buffer;
    ambienceNode.loop = true;

    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 420;
    filter.Q.value = 0.9;

    ambienceGain = c.createGain();
    ambienceGain.gain.value = perspective === "bystander" ? 0.065 : 0.008;

    ambienceNode.connect(filter);
    filter.connect(ambienceGain);
    ambienceGain.connect(masterGain);
    ambienceNode.start();
  }

  function updateAmbienceLevel() {
    if (!ambienceGain || !ctx) return;
    const target = !enabled ? 0 : perspective === "bystander" ? 0.065 : 0.006;
    ambienceGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
  }

  function cancelSpeech() {
    try {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  function speak(text, options) {
    if (!enabled || perspective === "bystander") return;
    try {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "id-ID";
      utter.rate = (options && options.rate) || 1.12;
      utter.pitch = (options && options.pitch) || 1.0;
      utter.volume = 0.9;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  function getChannelRatios(dirOrPan) {
    if (dirOrPan === "left" || (typeof dirOrPan === "number" && dirOrPan < -0.2)) {
      return { left: 1.0, right: 0.15 };
    }
    if (dirOrPan === "right" || (typeof dirOrPan === "number" && dirOrPan > 0.2)) {
      return { left: 0.15, right: 1.0 };
    }
    return { left: 1.0, right: 1.0 };
  }

  function playTone({ freq, endFreq, pan, dir, duration, gain, type }) {
    if (!enabled || perspective === "bystander") return;
    const c = ensureContext();
    if (!c) return;

    const now = c.currentTime;
    const dur = duration || 0.14;
    const osc = c.createOscillator();
    const env = c.createGain();

    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq || 440, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
    }

    const peak = gain || 0.22;
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);

    const ratios = getChannelRatios(dir !== undefined ? dir : (pan || 0));
    if (c.createChannelMerger) {
      const merger = c.createChannelMerger(2);
      const leftGain = c.createGain();
      const rightGain = c.createGain();
      leftGain.gain.setValueAtTime(ratios.left, now);
      rightGain.gain.setValueAtTime(ratios.right, now);
      env.connect(leftGain);
      env.connect(rightGain);
      leftGain.connect(merger, 0, 0);
      rightGain.connect(merger, 0, 1);
      merger.connect(masterGain);
    } else {
      env.connect(masterGain);
    }

    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  const AudioEngine = {
    unlock: function () {
      ensureContext();
      startAmbience();
    },

    setEnabled: function (val) {
      enabled = Boolean(val);
      if (!enabled) cancelSpeech();
      updateAmbienceLevel();
    },

    isEnabled: function () {
      return enabled;
    },

    setPerspective: function (mode) {
      perspective = mode === "bystander" ? "bystander" : "user";
      if (perspective === "bystander") {
        cancelSpeech();
        ensureContext();
        startAmbience();
      }
      updateAmbienceLevel();
    },

    getPerspective: function () {
      return perspective;
    },

    playDirectionCue: function (dir) {
      const map = {
        left: { freq: 440, spoken: "Ini suara kiri" },
        center: { freq: 560, spoken: "Ini suara tengah" },
        right: { freq: 700, spoken: "Ini suara kanan" }
      };
      const item = map[dir] || map.center;
      if (perspective === "bystander") return;
      try {
        if (navigator && typeof navigator.vibrate === "function") {
          navigator.vibrate(dir === "center" ? [25, 20, 25] : 30);
        }
      } catch (_) {}
      playTone({ freq: item.freq, dir: dir, duration: 0.22, gain: 0.24, type: "sine" });
      setTimeout(function () {
        speak(item.spoken);
      }, 140);
    },

    playSpatialFocus: function (node) {
      if (!node || perspective === "bystander") return;
      const dir = node.dir || (node.pan < -0.2 ? "left" : node.pan > 0.2 ? "right" : "center");
      try {
        if (navigator && typeof navigator.vibrate === "function") {
          navigator.vibrate(dir === "center" ? [25, 20, 25] : 30);
        }
      } catch (_) {}
      playTone({
        freq: node.pitch,
        endFreq: node.pitch * 1.03,
        dir: dir,
        duration: 0.16,
        gain: 0.22,
        type: node.kind === "confirm" ? "triangle" : "sine"
      });
      setTimeout(function () {
        speak(node.spoken, { rate: 1.18 });
      }, 130);
    },

    playBoundaryKnock: function (pan) {
      playTone({ freq: 195, endFreq: 95, pan: pan || 0, duration: 0.075, gain: 0.18, type: "triangle" });
    },

    playPinchClick: function (pan, pitch) {
      playTone({ freq: (pitch || 520) * 1.15, endFreq: (pitch || 520) * 1.45, pan: pan || 0, duration: 0.075, gain: 0.24, type: "square" });
    },

    playNfcLock: function (amountText) {
      if (perspective === "bystander") return;
      playTone({ freq: 587.33, pan: -0.25, duration: 0.18, gain: 0.2, type: "sine" });
      setTimeout(function () {
        playTone({ freq: 880, pan: 0.25, duration: 0.28, gain: 0.2, type: "sine" });
      }, 95);
      speak("Sesi privat aktif. Nominal " + amountText + ". Layar terminal disembunyikan.");
    },

    playZkVerified: function () {
      if (perspective === "bystander") return;
      const chord = [
        { freq: 523.25, pan: -0.5, delay: 0 },
        { freq: 659.25, pan: 0.0, delay: 90 },
        { freq: 783.99, pan: 0.5, delay: 180 },
        { freq: 1046.5, pan: 0.0, delay: 290 }
      ];
      chord.forEach(function (n) {
        setTimeout(function () {
          playTone({ freq: n.freq, pan: n.pan, duration: 0.36, gain: 0.18, type: "sine" });
        }, n.delay);
      });
      speak("Terverifikasi Zero-Knowledge. Transaksi disetujui tanpa mengekspos PIN atau saldo.", { force: true });
    },

    playErrorBuzz: function (reason) {
      if (perspective === "bystander") return;
      playTone({ freq: 185, endFreq: 135, pan: -0.3, duration: 0.18, gain: 0.26, type: "sawtooth" });
      setTimeout(function () {
        playTone({ freq: 165, endFreq: 110, pan: 0.3, duration: 0.22, gain: 0.26, type: "sawtooth" });
      }, 170);
      speak(reason || "Bukti ditolak. PIN atau saldo tidak memenuhi syarat.", { force: true });
    },

    playSpatialSweep: function () {
      if (perspective === "bystander") {
        startAmbience();
        return;
      }
      const cues = [
        { pan: -0.9, freq: 380, delay: 0 },
        { pan: -0.45, freq: 480, delay: 180 },
        { pan: 0, freq: 580, delay: 360 },
        { pan: 0.45, freq: 680, delay: 540 },
        { pan: 0.9, freq: 780, delay: 720 }
      ];
      cues.forEach(function (c) {
        setTimeout(function () {
          playTone({ freq: c.freq, pan: c.pan, duration: 0.16, gain: 0.2, type: "sine" });
        }, c.delay);
      });
      speak("Uji audio spasial tiga dimensi dari kiri ke kanan aktif.");
    }
  };

  window.SonicZK.AudioEngine = AudioEngine;
})();
