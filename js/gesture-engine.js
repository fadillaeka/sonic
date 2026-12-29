/* ==========================================================================
   SONIC-ZK Edge-AI Micro-Gesture Engine & 4-Channel Haptic Visualizer
   Palette harmonized to Figma (Obsidian #141213, Mauve #C49BB0, Emerald)
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let width = 320;
  let height = 225;
  let activeGesture = "Idle (Siap)";
  let gesturePulse = 0;
  let offsetX = 0;
  let offsetY = 0;
  let targetOffsetX = 0;
  let targetOffsetY = 0;
  let pinchAmount = 0;
  let pointerStart = null;
  let onGestureCallback = null;

  const BONES = [
    [0,1],[1,2],[2,3],[3,4],
    [0,5],[5,6],[6,7],[7,8],
    [0,9],[9,10],[10,11],[11,12],
    [0,13],[13,14],[14,15],[15,16],
    [0,17],[17,18],[18,19],[19,20],
    [5,9],[9,13],[13,17]
  ];

  function getHandPoints(cx, cy, scale, pinch, dx, dy, t) {
    const breathe = Math.sin(t * 0.003) * 2;
    const bx = cx + dx * 28;
    const by = cy + dy * 18 + breathe;

    const raw = [
      [0, 56],
      [-24, 38], [-38, 18], [-44, -2], [-42 + pinch * 22, -18 + pinch * 6],
      [-18, 8], [-22, -22], [-22 + pinch * 8, -44 + pinch * 18], [-18 + pinch * 16, -62 + pinch * 34],
      [-2, 4], [-2, -30], [-2, -56], [-2, -74],
      [14, 8], [16, -24], [18, -48], [18, -64],
      [28, 16], [34, -8], [38, -28], [40, -42]
    ];

    return raw.map(function (pt) {
      return [bx + pt[0] * scale, by + pt[1] * scale];
    });
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawFrame(t) {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "#141213";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(196, 155, 176, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 24; x < width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 24; y < height; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const cx = width * 0.52;
    const cy = height * 0.56;
    const coneGrad = ctx.createLinearGradient(0, 0, cx + 60, cy + 40);
    coneGrad.addColorStop(0, "rgba(150, 116, 134, 0.24)");
    coneGrad.addColorStop(1, "rgba(150, 116, 134, 0.02)");
    ctx.beginPath();
    ctx.moveTo(16, 22);
    ctx.lineTo(width * 0.86, height * 0.24);
    ctx.lineTo(width * 0.72, height * 0.96);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    offsetX += (targetOffsetX - offsetX) * 0.22;
    offsetY += (targetOffsetY - offsetY) * 0.22;
    pinchAmount *= 0.90;
    gesturePulse *= 0.92;

    const scale = Math.min(width, height) / 210;
    const pts = getHandPoints(cx, cy, scale, pinchAmount, offsetX, offsetY, t);

    ctx.strokeStyle = gesturePulse > 0.25 ? "#34D399" : "#C49BB0";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    BONES.forEach(function (pair) {
      const a = pts[pair[0]];
      const b = pts[pair[1]];
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    });

    if (pinchAmount > 0.18) {
      const tx = (pts[4][0] + pts[8][0]) / 2;
      const ty = (pts[4][1] + pts[8][1]) / 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 12 + (1 - pinchAmount) * 18, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(52, 211, 153, " + (pinchAmount * 0.9).toFixed(2) + ")";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    pts.forEach(function (pt, idx) {
      const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], isTip ? 4.2 : 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isTip ? (gesturePulse > 0.25 ? "#34D399" : "#E06B58") : "#F3EEF0";
      ctx.fill();
    });

    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#9F969A";
    ctx.fillText("EDGE-AI LOCAL · 21 KEYPOINTS", 12, 18);
    ctx.fillStyle = gesturePulse > 0.2 ? "#34D399" : "#E4C7D6";
    ctx.fillText("GESTUR: " + activeGesture.toUpperCase(), 12, height - 10);

    rafId = window.requestAnimationFrame(drawFrame);
  }

  function pulseHaptics(channel) {
    const map = {
      L: ["haptic-left"],
      C: ["haptic-center"],
      R: ["haptic-right"],
      K: ["haptic-confirm"],
      ALL: ["haptic-left", "haptic-center", "haptic-right", "haptic-confirm"]
    };
    const ids = map[channel] || ["haptic-center"];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove("is-pulsing");
      void el.offsetWidth;
      el.classList.add("is-pulsing");
      window.setTimeout(function () {
        el.classList.remove("is-pulsing");
      }, 240);
    });

    try {
      if (navigator && typeof navigator.vibrate === "function") {
        navigator.vibrate(channel === "K" ? [45, 30, 45] : 28);
      }
    } catch (_) {}
  }

  const GestureEngine = {
    init: function (canvasId, onGesture) {
      canvas = document.getElementById(canvasId);
      onGestureCallback = onGesture;
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      resize();

      canvas.addEventListener("pointerdown", function (e) {
        pointerStart = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener("pointerup", function (e) {
        if (!pointerStart || !onGestureCallback) return;
        const dx = e.clientX - pointerStart.x;
        const dy = e.clientY - pointerStart.y;
        pointerStart = null;
        if (Math.hypot(dx, dy) < 22) {
          onGestureCallback("pinch");
        } else if (Math.abs(dx) > Math.abs(dy)) {
          onGestureCallback(dx > 0 ? "right" : "left");
        } else if (dy > 0) {
          onGestureCallback("center");
        }
      });

      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(drawFrame);
    },

    resize: resize,

    triggerVisual: function (type, hapticChannel) {
      gesturePulse = 1.0;

      if (type === "left") { activeGesture = "Geser Kiri"; targetOffsetX = -1.0; targetOffsetY = 0.0; }
      else if (type === "center") { activeGesture = "Geser Tengah"; targetOffsetX = 0.0; targetOffsetY = 0.0; }
      else if (type === "right") { activeGesture = "Geser Kanan"; targetOffsetX = 1.0; targetOffsetY = 0.0; }
      else if (type === "pinch") { activeGesture = "Air Pinch (Oke)"; pinchAmount = 1.0; }
      else { activeGesture = "Idle"; targetOffsetX = 0.0; targetOffsetY = 0.0; }

      if (hapticChannel) pulseHaptics(hapticChannel);

      return { gesture: activeGesture };
    },

    pulseHaptics: pulseHaptics,

    getMetrics: function () {
      return { activeGesture: activeGesture };
    }
  };

  window.SonicZK.GestureEngine = GestureEngine;
})();
