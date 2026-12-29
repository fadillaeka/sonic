/* ==========================================================================
   SONIC-ZK 3D Acoustic-AR Soundscape Radar + Screen 03 Live Audio Waveform
   Palette harmonized to Figma (Obsidian #141213, Dusty Mauve #C49BB0, Plum)
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let width = 460;
  let height = 295;
  let focusedIndex = 1;
  let perspective = "user";
  let eyesFree = false;
  let onNodeSelect = null;
  let lastNodesPos = [];

  /* Screen 03 vertical-bar waveform canvas */
  let waveCanvas = null;
  let waveCtx = null;
  let waveRafId = null;
  let waveW = 320;
  let waveH = 92;
  let waveEnergy = 0.65;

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

  function resizeWaveform() {
    if (!waveCanvas) return;
    const rect = waveCanvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    waveW = rect.width;
    waveH = rect.height;
    waveCanvas.width = Math.round(waveW * dpr);
    waveCanvas.height = Math.round(waveH * dpr);
    waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function mapNodeToCanvas(node) {
    const cx = width * 0.5;
    const headY = height * 0.80;
    const spreadX = Math.min(width * 0.36, 155);
    const spreadY = Math.min(height * 0.42, 128);
    return {
      x: cx + node.x * spreadX,
      y: headY - 122 + node.y * spreadY * 0.72
    };
  }

  function drawFrame(t) {
    if (!ctx) return;
    const nodes = (window.SonicZK.DATA && window.SonicZK.DATA.SPATIAL_KEYPAD) || [];
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const headY = height * 0.80;
    const bgGrad = ctx.createRadialGradient(cx, headY - 30, 12, cx, headY - 30, width * 0.6);
    bgGrad.addColorStop(0, perspective === "bystander" ? "rgba(168, 62, 43, 0.14)" : "rgba(150, 116, 134, 0.22)");
    bgGrad.addColorStop(1, "#141213");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Distance rings
    ctx.strokeStyle = "rgba(243, 238, 240, 0.12)";
    ctx.lineWidth = 1;
    [68, 128, 192].forEach(function (r) {
      ctx.beginPath();
      ctx.arc(cx, headY, r, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    });

    // Bystander zone indicator (1m)
    const bx = Math.min(width - 42, cx + 170);
    const by = headY - 18;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fillStyle = perspective === "bystander" ? "rgba(224, 107, 88, 0.28)" : "rgba(243, 238, 240, 0.08)";
    ctx.fill();
    ctx.strokeStyle = perspective === "bystander" ? "#E06B58" : "rgba(243, 238, 240, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = "600 9px ui-monospace, Consolas, monospace";
    ctx.fillStyle = perspective === "bystander" ? "#FCA5A5" : "#B8ACB2";
    ctx.textAlign = "center";
    ctx.fillText("PUBLIK 1m", bx, by + 23);
    ctx.fillText(perspective === "bystander" ? "LOW LEAK" : "SILENT", bx, by + 34);

    // Active directional acoustic beam
    const activeNode = nodes[focusedIndex];
    if (activeNode && perspective === "user") {
      const target = mapNodeToCanvas(activeNode);
      const pulse = (t * 0.0018) % 1;
      ctx.beginPath();
      ctx.moveTo(cx, headY - 16);
      ctx.lineTo(target.x, target.y);
      ctx.strokeStyle = "rgba(196, 155, 176, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -t * 0.03;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(target.x, target.y, 17 + pulse * 17, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(196, 155, 176, " + ((1 - pulse) * 0.7).toFixed(2) + ")";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Spatial keypad nodes
    lastNodesPos = [];
    nodes.forEach(function (node, idx) {
      const pos = mapNodeToCanvas(node);
      lastNodesPos.push({ idx: idx, x: pos.x, y: pos.y, node: node });
      const isFocused = idx === focusedIndex;
      const r = isFocused ? 16 : 12.5;

      ctx.beginPath();
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
      if (perspective === "bystander") {
        ctx.fillStyle = "rgba(52, 46, 49, 0.4)";
        ctx.strokeStyle = "rgba(184, 172, 178, 0.2)";
      } else if (isFocused) {
        ctx.fillStyle = node.kind === "confirm" ? "rgba(52, 211, 153, 0.28)" : "rgba(196, 155, 176, 0.30)";
        ctx.strokeStyle = node.kind === "confirm" ? "#34D399" : "#E4C7D6";
      } else {
        ctx.fillStyle = "rgba(28, 26, 27, 0.88)";
        ctx.strokeStyle = "rgba(196, 155, 176, 0.34)";
      }
      ctx.lineWidth = isFocused ? 2.4 : 1.2;
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (perspective === "bystander") {
        ctx.fillStyle = "rgba(184, 172, 178, 0.3)";
        ctx.font = "700 10px ui-monospace, Consolas, monospace";
        ctx.fillText("?", pos.x, pos.y);
      } else if (eyesFree) {
        ctx.fillStyle = isFocused ? "#E4C7D6" : "rgba(184, 172, 178, 0.4)";
        ctx.font = "700 11px ui-monospace, Consolas, monospace";
        ctx.fillText("•", pos.x, pos.y);
      } else {
        ctx.fillStyle = isFocused ? "#FFFFFF" : "#D9CDD3";
        ctx.font = "700 " + (node.label.length > 2 ? "8px" : "11px") + " ui-monospace, Consolas, monospace";
        ctx.fillText(node.label === "Hapus" ? "DEL" : (node.label === "Kirim" ? "OK" : node.label), pos.x, pos.y);
      }
    });

    // User head icon with bone-conduction arcs
    ctx.beginPath();
    ctx.arc(cx, headY, 19, 0, Math.PI * 2);
    ctx.fillStyle = "#221A1F";
    ctx.strokeStyle = "#C49BB0";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    const arcPulse = Math.sin(t * 0.008) * 0.25 + 0.75;
    if (perspective === "user") {
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.arc(cx + side * 21, headY, 7, side === -1 ? Math.PI * 0.7 : -Math.PI * 0.3, side === -1 ? Math.PI * 1.3 : Math.PI * 0.3);
        ctx.strokeStyle = "rgba(228, 199, 214, " + arcPulse.toFixed(2) + ")";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      });
    }

    ctx.font = "700 9px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#F3EEF0";
    ctx.textAlign = "center";
    ctx.fillText("USER", cx, headY + 1);

    ctx.textAlign = "left";
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = perspective === "bystander" ? "#FCA5A5" : "#E4C7D6";
    const statusText = perspective === "bystander"
      ? "MODE PUBLIK (1m): AUDIO & KEYPAD TIDAK TERDETEKSI"
      : (activeNode
          ? "PAN " + activeNode.pan.toFixed(2) + " · PITCH " + activeNode.pitch + " Hz · " + activeNode.elev.toUpperCase()
          : "AUDIO SPASIAL AKTIF");
    ctx.fillText(statusText, 12, 16);

    rafId = window.requestAnimationFrame(drawFrame);
  }

  /* Animated symmetric vertical-bar waveform matching Figma Screen 03 */
  function drawWaveform(t) {
    if (!waveCtx) return;
    waveCtx.clearRect(0, 0, waveW, waveH);

    const bars = 33;
    const gap = waveW / bars;
    const barW = Math.max(2, Math.min(3.2, gap * 0.38));
    const midY = waveH / 2;

    waveEnergy = Math.max(0.55, waveEnergy * 0.96);

    for (let i = 0; i < bars; i++) {
      const distFromCenter = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
      const envelope = Math.max(0.14, 1 - Math.pow(distFromCenter, 1.35));

      let amp;
      if (perspective === "bystander") {
        amp = 2; // Flat silent line for bystander perspective
      } else {
        const wave = Math.abs(Math.sin(t * 0.0042 + i * 0.52) * Math.cos(t * 0.0021 - i * 0.28));
        amp = (4 + wave * (waveH * 0.42) * waveEnergy) * envelope;
      }

      const x = i * gap + (gap - barW) / 2;
      const isPeak = amp > waveH * 0.22;
      waveCtx.fillStyle = perspective === "bystander"
        ? "#4C4448"
        : (isPeak ? "#E06B58" : "#967486");
      waveCtx.fillRect(x, midY - amp, barW, amp * 2);
    }

    waveRafId = window.requestAnimationFrame(drawWaveform);
  }

  const RadarView = {
    init: function (canvasId, onSelect) {
      canvas = document.getElementById(canvasId);
      onNodeSelect = onSelect;
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      resize();

      canvas.addEventListener("click", function (e) {
        if (!onNodeSelect) return;
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        for (let i = 0; i < lastNodesPos.length; i++) {
          const item = lastNodesPos[i];
          if (Math.hypot(mx - item.x, my - item.y) <= 22) {
            onNodeSelect(item.idx);
            break;
          }
        }
      });

      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(drawFrame);
    },

    initWaveform: function (canvasId) {
      waveCanvas = document.getElementById(canvasId);
      if (!waveCanvas) return;
      waveCtx = waveCanvas.getContext("2d");
      resizeWaveform();
      if (waveRafId) window.cancelAnimationFrame(waveRafId);
      waveRafId = window.requestAnimationFrame(drawWaveform);
    },

    pulseWaveform: function () {
      waveEnergy = 1.25;
    },

    resize: function () {
      resize();
      resizeWaveform();
    },

    resizeWaveform: resizeWaveform,

    setState: function (opts) {
      if (typeof opts.focusedIndex === "number") focusedIndex = opts.focusedIndex;
      if (opts.perspective) perspective = opts.perspective;
      if (typeof opts.eyesFree === "boolean") eyesFree = opts.eyesFree;
    }
  };

  window.SonicZK.RadarView = RadarView;
})();
