/* ==========================================================================
   SONIC-ZK Interactive 3D Product Demonstration Engine
   Pure-JS 3D perspective renderer (zero external deps, safe on file://)
   Matches Figma palette: Warm Parchment, Deep Plum, Obsidian Privacy Mode
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let width = 920;
  let height = 470;

  let stage = 1; // 1..5
  let isPlaying = true;
  let showLabels = true;
  let stageElapsedMs = 0;
  let lastFrameTime = 0;
  let onStageChangeCb = null;

  /* Camera state (smoothly interpolated toward target) */
  const CAM_PRESETS = {
    iso:       { yaw: -0.62, pitch: 0.30, dist: 6.2 },
    side:      { yaw:  0.02, pitch: 0.14, dist: 5.5 },
    user:      { yaw: -1.32, pitch: 0.24, dist: 4.5 },
    bystander: { yaw: -2.42, pitch: 0.28, dist: 6.0 }
  };

  let yaw = CAM_PRESETS.iso.yaw;
  let pitch = CAM_PRESETS.iso.pitch;
  let dist = CAM_PRESETS.iso.dist;
  let targetYaw = yaw;
  let targetPitch = pitch;
  let targetDist = dist;

  let dragging = false;
  let dragStart = null;
  let lookAt = { x: 0.0, y: 1.02, z: 0.0 };

  /* Smooth actor animation params */
  let anim = {
    phoneReach: 0,    // 0 = relaxed at waist, 1 = tapping NFC pad
    handRaise: 0,     // 0 = relaxed, 1 = gesturing in glasses FOV
    cashOut: 0,       // 0 = inside slot, 1 = dispensed
    zkProgress: 0     // 0..1 packet flight along arc
  };

  /* ----------------------------------------------------------------------
     Math & Color Utilities
     ---------------------------------------------------------------------- */
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function parseHex(hex) {
    const clean = hex.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }

  function shadeHex(hex, factor) {
    const rgb = parseHex(hex);
    const r = clamp(Math.round(rgb[0] * factor), 0, 255);
    const g = clamp(Math.round(rgb[1] * factor), 0, 255);
    const b = clamp(Math.round(rgb[2] * factor), 0, 255);
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  function vecSub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
  function vecCross(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  }
  function vecDot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
  function vecNorm(v) {
    const len = Math.hypot(v.x, v.y, v.z) || 1;
    return { x: v.x / len, y: v.y / len, z: v.z / len };
  }

  const LIGHT_DIR = vecNorm({ x: 0.48, y: 0.82, z: -0.45 });

  /* ----------------------------------------------------------------------
     Camera Projection
     ---------------------------------------------------------------------- */
  function getCameraBasis() {
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);

    const pos = {
      x: lookAt.x + dist * Math.sin(yaw) * cp,
      y: lookAt.y + dist * sp,
      z: lookAt.z - dist * Math.cos(yaw) * cp
    };

    const forward = vecNorm(vecSub(lookAt, pos));
    const worldUp = { x: 0, y: 1, z: 0 };
    const right = vecNorm(vecCross(worldUp, forward));
    const up = vecCross(forward, right);

    return { pos: pos, forward: forward, right: right, up: up, fov: Math.min(width, height) * 1.18 };
  }

  function project(pt, cam) {
    const rel = vecSub(pt, cam.pos);
    const z = vecDot(rel, cam.forward);
    if (z <= 0.15) return null;
    const x = vecDot(rel, cam.right);
    const y = vecDot(rel, cam.up);
    const scale = cam.fov / z;
    return {
      x: width * 0.5 + x * scale,
      y: height * 0.54 - y * scale,
      z: z,
      scale: scale
    };
  }

  /* ----------------------------------------------------------------------
     Geometry Builders (Collected into z-sorted draw queue)
     ---------------------------------------------------------------------- */
  function addBox(queue, cam, cx, cy, cz, w, h, d, color, opts) {
    const o = opts || {};
    const rx = o.rotX || 0;
    const ry = o.rotY || 0;
    const hw = w * 0.5, hh = h * 0.5, hd = d * 0.5;

    const localVerts = [
      { x: -hw, y: -hh, z: -hd }, { x:  hw, y: -hh, z: -hd },
      { x:  hw, y:  hh, z: -hd }, { x: -hw, y:  hh, z: -hd },
      { x: -hw, y: -hh, z:  hd }, { x:  hw, y: -hh, z:  hd },
      { x:  hw, y:  hh, z:  hd }, { x: -hw, y:  hh, z:  hd }
    ];

    const crx = Math.cos(rx), srx = Math.sin(rx);
    const cry = Math.cos(ry), sry = Math.sin(ry);

    const worldVerts = localVerts.map(function (v) {
      // Rotate X then Y
      const y1 = v.y * crx - v.z * srx;
      const z1 = v.y * srx + v.z * crx;
      const x2 = v.x * cry + z1 * sry;
      const z2 = -v.x * sry + z1 * cry;
      return { x: cx + x2, y: cy + y1, z: cz + z2 };
    });

    const faces = [
      [0, 1, 2, 3], // back (-z)
      [5, 4, 7, 6], // front (+z)
      [4, 0, 3, 7], // left (-x)
      [1, 5, 6, 2], // right (+x)
      [3, 2, 6, 7], // top (+y)
      [4, 5, 1, 0]  // bottom (-y)
    ];

    faces.forEach(function (idx, fi) {
      const pts3 = idx.map(function (i) { return worldVerts[i]; });
      const proj = pts3.map(function (p) { return project(p, cam); });
      if (proj.some(function (p) { return !p; })) return;

      const e1 = vecSub(pts3[1], pts3[0]);
      const e2 = vecSub(pts3[2], pts3[0]);
      const normal = vecNorm(vecCross(e1, e2));

      // Backface culling (in right-handed screen basis check centroid->cam)
      const cent = {
        x: (pts3[0].x + pts3[1].x + pts3[2].x + pts3[3].x) * 0.25,
        y: (pts3[0].y + pts3[1].y + pts3[2].y + pts3[3].y) * 0.25,
        z: (pts3[0].z + pts3[1].z + pts3[2].z + pts3[3].z) * 0.25
      };
      const toCam = vecSub(cam.pos, cent);
      if (vecDot(normal, toCam) < -0.01 && !o.doubleSided) return;

      const diff = Math.max(0, vecDot(normal, LIGHT_DIR));
      const shade = o.unlit ? 1.0 : (0.64 + diff * 0.42);
      const faceColor = (o.faceColors && o.faceColors[fi]) ? o.faceColors[fi] : color;
      const depth = proj.reduce(function (sum, p) { return sum + p.z; }, 0) * 0.25;

      queue.push({
        type: "poly",
        depth: depth + (o.depthBias || 0),
        pts: proj,
        fill: o.alpha !== undefined ? faceColor : shadeHex(faceColor, shade),
        alpha: o.alpha,
        stroke: o.stroke !== undefined ? o.stroke : "rgba(31,24,27,0.18)",
        lineWidth: o.lineWidth || 0.85
      });
    });
  }

  function addLine3D(queue, cam, a, b, color, lineWidth, dashed, depthBias) {
    const pa = project(a, cam);
    const pb = project(b, cam);
    if (!pa || !pb) return;
    queue.push({
      type: "line",
      depth: (pa.z + pb.z) * 0.5 + (depthBias || 0),
      a: pa,
      b: pb,
      color: color,
      lineWidth: lineWidth || 1.5,
      dashed: Boolean(dashed)
    });
  }

  function addRing3D(queue, cam, center, radius, axis, color, lineWidth, alpha, segs) {
    const count = segs || 28;
    const pts = [];
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      let p;
      if (axis === "y") {
        p = { x: center.x + Math.cos(a) * radius, y: center.y, z: center.z + Math.sin(a) * radius };
      } else if (axis === "x") {
        p = { x: center.x, y: center.y + Math.cos(a) * radius, z: center.z + Math.sin(a) * radius };
      } else {
        p = { x: center.x + Math.cos(a) * radius, y: center.y + Math.sin(a) * radius, z: center.z };
      }
      const pr = project(p, cam);
      if (pr) pts.push(pr);
    }
    if (pts.length < 3) return;
    const avgZ = pts.reduce(function (s, p) { return s + p.z; }, 0) / pts.length;
    queue.push({
      type: "path",
      depth: avgZ - 0.05,
      pts: pts,
      color: color,
      lineWidth: lineWidth || 1.6,
      alpha: alpha !== undefined ? alpha : 0.85
    });
  }

  function drawCallout(cam, worldPos, title, sub, tone) {
    if (!showLabels) return;
    const p = project(worldPos, cam);
    if (!p) return;

    const bg = tone === "dark"
      ? "rgba(18,17,18,0.90)"
      : (tone === "emerald" ? "rgba(31,110,83,0.92)" : (tone === "plum" ? "rgba(78,51,66,0.92)" : "rgba(247,243,238,0.94)"));
    const fg = tone === "light" ? "#1F181B" : "#F7F3EE";
    const subFg = tone === "light" ? "#685D62" : "rgba(247,243,238,0.82)";
    const border = tone === "light" ? "rgba(78,51,66,0.35)" : "rgba(247,243,238,0.22)";

    ctx.save();
    ctx.font = "700 10.5px ui-monospace, Consolas, monospace";
    const tw = ctx.measureText(title).width;
    ctx.font = "500 9.5px Inter, -apple-system, sans-serif";
    const sw = sub ? ctx.measureText(sub).width : 0;
    const boxW = Math.max(tw, sw) + 16;
    const boxH = sub ? 32 : 20;

    const x = clamp(p.x - boxW * 0.5, 10, width - boxW - 10);
    const y = clamp(p.y - boxH - 8, 10, height - boxH - 10);

    // Leader dot
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = tone === "emerald" ? "#1F6E53" : "#4E3342";
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, boxW, boxH, 4) : ctx.rect(x, y, boxW, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = fg;
    ctx.fillText(title, x + 8, y + 5);
    if (sub) {
      ctx.font = "500 9.5px Inter, -apple-system, sans-serif";
      ctx.fillStyle = subFg;
      ctx.fillText(sub, x + 8, y + 18);
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------------------
     Main Scene Assembly
     ---------------------------------------------------------------------- */
  function drawScene(nowMs) {
    if (!ctx) return;

    const dt = lastFrameTime ? Math.min(0.05, (nowMs - lastFrameTime) / 1000) : 0.016;
    lastFrameTime = nowMs;

    // Auto-advance timeline when playing
    if (isPlaying) {
      stageElapsedMs += dt * 1000;
      if (stageElapsedMs >= 3600) {
        stageElapsedMs = 0;
        stage = stage >= 5 ? 1 : stage + 1;
        if (onStageChangeCb) onStageChangeCb(stage);
      }
    }

    // Smooth camera orbit interpolation
    yaw = lerp(yaw, targetYaw, 0.09);
    pitch = lerp(pitch, targetPitch, 0.09);
    dist = lerp(dist, targetDist, 0.09);

    // Smooth stage target animations
    const tReach = (stage === 2 || stage === 3 || stage === 4) ? 1 : 0.15;
    const tRaise = stage === 3 ? 1 : (stage === 4 ? 0.55 : 0.08);
    const tCash = stage === 5 ? 1 : 0;

    anim.phoneReach = lerp(anim.phoneReach, tReach, 0.08);
    anim.handRaise = lerp(anim.handRaise, tRaise, 0.08);
    anim.cashOut = lerp(anim.cashOut, tCash, 0.07);
    anim.zkProgress = stage === 4 ? ((nowMs * 0.00085) % 1) : 0;

    // Studio background (warm architectural cream gradient)
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#F7F3EE");
    bg.addColorStop(0.65, "#EFEAE4");
    bg.addColorStop(1, "#E5DDD3");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const cam = getCameraBasis();
    const queue = [];

    /* 1. Architectural floor grid */
    for (let gx = -3.0; gx <= 3.0; gx += 0.6) {
      addLine3D(queue, cam, { x: gx, y: 0, z: -2.4 }, { x: gx, y: 0, z: 2.4 }, "rgba(78,51,66,0.09)", 1, false, 8);
    }
    for (let gz = -2.4; gz <= 2.4; gz += 0.6) {
      addLine3D(queue, cam, { x: -3.0, y: 0, z: gz }, { x: 3.0, y: 0, z: gz }, "rgba(78,51,66,0.09)", 1, false, 8);
    }

    // Distance line between User (-0.82) and Bystander (-1.92) -> ~1.0 m
    addLine3D(queue, cam, { x: -0.82, y: 0.015, z: -0.18 }, { x: -1.92, y: 0.015, z: -0.56 }, "#A83E2B", 1.8, true, 3);

    /* 2. ATM-SMD-04 Kiosk (located at x = +1.05) */
    const atmX = 1.05;
    // Base pedestal
    addBox(queue, cam, atmX, 0.44, 0, 0.92, 0.88, 0.72, "#D9D0C6");
    // Upper chassis
    addBox(queue, cam, atmX + 0.08, 1.38, 0, 0.76, 1.04, 0.74, "#EAE2D8");
    // Top plum canopy band matching Figma Screen A
    addBox(queue, cam, atmX + 0.08, 1.92, 0, 0.78, 0.09, 0.76, "#4E3342");
    // Sloped NFC shelf facing user (-x)
    addBox(queue, cam, atmX - 0.36, 0.86, 0, 0.44, 0.07, 0.68, "#C7BDB2");
    // NFC pad surface
    const nfcActive = stage === 2 || stage === 3 || stage === 4;
    addBox(queue, cam, atmX - 0.42, 0.905, 0, 0.24, 0.015, 0.28, nfcActive ? "#1F6E53" : "#4E3342", { unlit: nfcActive });

    // ATM touchscreen color reflects Screen A (idle), Screen B (privacy dark), Screen C (blush dispense)
    const screenCol = (stage === 1) ? "#F7F3EE" : (stage === 5 ? "#F1E8ED" : "#121112");
    addBox(queue, cam, atmX - 0.305, 1.44, 0, 0.03, 0.62, 0.56, screenCol, { unlit: true, stroke: "#4E3342", lineWidth: 1.5 });
    // Mini status header stripe on ATM screen
    if (stage === 1) {
      addBox(queue, cam, atmX - 0.322, 1.69, 0, 0.01, 0.07, 0.52, "#4E3342", { unlit: true });
    } else if (stage === 5) {
      addBox(queue, cam, atmX - 0.322, 1.69, 0, 0.01, 0.07, 0.52, "#1F6E53", { unlit: true });
    }

    // Cash dispenser slot & animated banknotes sliding out in Stage 5
    addBox(queue, cam, atmX - 0.32, 0.68, 0, 0.05, 0.08, 0.42, "#3B2330");
    if (anim.cashOut > 0.05) {
      const cashOffset = anim.cashOut * 0.22;
      addBox(queue, cam, atmX - 0.36 - cashOffset, 0.68, 0, 0.20, 0.018, 0.30, "#1F6E53", { unlit: true, stroke: "#0F3D2D" });
      addBox(queue, cam, atmX - 0.36 - cashOffset * 0.85, 0.698, 0.02, 0.18, 0.014, 0.28, "#34D399", { unlit: true, stroke: "#0F3D2D" });
    }

    // Pulsing NFC halo
    const nfcPulse = (nowMs * 0.0022) % 1;
    addRing3D(
      queue, cam,
      { x: atmX - 0.42, y: 0.92, z: 0 },
      0.12 + nfcPulse * 0.18,
      "y",
      nfcActive ? "#1F6E53" : "#4E3342",
      1.8,
      (1 - nfcPulse) * 0.85
    );

    /* 3. Articulated 3D Blind User (located at x = -0.82) */
    const ux = -0.82;
    const uz = -0.02;
    const breath = Math.sin(nowMs * 0.0026) * 0.012;

    // Shoes & Legs
    addBox(queue, cam, ux, 0.05, uz - 0.10, 0.24, 0.10, 0.11, "#2A2427");
    addBox(queue, cam, ux, 0.05, uz + 0.10, 0.24, 0.10, 0.11, "#2A2427");
    addBox(queue, cam, ux, 0.44, uz - 0.10, 0.15, 0.72, 0.14, "#3A3136");
    addBox(queue, cam, ux, 0.44, uz + 0.10, 0.15, 0.72, 0.14, "#3A3136");
    // Torso (deep slate-plum jacket)
    addBox(queue, cam, ux, 1.09 + breath, uz, 0.28, 0.58, 0.42, "#4E3342");
    // White cane held lightly beside right leg (complementary primary mobility aid)
    addLine3D(queue, cam, { x: ux + 0.10, y: 0.78, z: uz - 0.30 }, { x: ux + 0.48, y: 0.02, z: uz - 0.52 }, "#FFFFFF", 3, false);
    addLine3D(queue, cam, { x: ux + 0.40, y: 0.17, z: uz - 0.47 }, { x: ux + 0.48, y: 0.02, z: uz - 0.52 }, "#A83E2B", 3.4, false);

    // Head & Hair
    addBox(queue, cam, ux, 1.54 + breath, uz, 0.24, 0.26, 0.23, "#D9B39A");
    addBox(queue, cam, ux - 0.02, 1.66 + breath, uz, 0.26, 0.09, 0.25, "#2F2429");

    // Bone-Conduction Smart Glasses (signature wearable)
    addBox(queue, cam, ux + 0.125, 1.56 + breath, uz, 0.035, 0.055, 0.24, "#121112");
    addBox(queue, cam, ux + 0.02, 1.56 + breath, uz + 0.125, 0.22, 0.032, 0.028, "#121112");
    addBox(queue, cam, ux + 0.02, 1.56 + breath, uz - 0.125, 0.22, 0.032, 0.028, "#121112");
    // Bone-conduction temple transducers
    addBox(queue, cam, ux - 0.01, 1.545 + breath, uz + 0.135, 0.07, 0.055, 0.03, "#967486");
    addBox(queue, cam, ux - 0.01, 1.545 + breath, uz - 0.135, 0.07, 0.055, 0.03, "#967486");

    // Private bone-conduction acoustic arcs around head (active Stages 2–5)
    if (stage >= 2) {
      const aPulse = (nowMs * 0.0026) % 1;
      addRing3D(queue, cam, { x: ux, y: 1.55 + breath, z: uz + 0.17 }, 0.06 + aPulse * 0.14, "z", "#967486", 1.8, (1 - aPulse) * 0.9);
      addRing3D(queue, cam, { x: ux, y: 1.55 + breath, z: uz - 0.17 }, 0.06 + aPulse * 0.14, "z", "#967486", 1.8, (1 - aPulse) * 0.9);
    }

    // Left Arm + Smartphone moving smoothly toward ATM NFC pad
    const phoneX = lerp(ux + 0.36, atmX - 0.42, anim.phoneReach);
    const phoneY = lerp(0.96, 1.00, anim.phoneReach) + Math.sin(nowMs * 0.003) * 0.01;
    const phoneZ = 0.08 * (1 - anim.phoneReach);
    addLine3D(queue, cam, { x: ux + 0.04, y: 1.30 + breath, z: uz + 0.24 }, { x: (ux + phoneX) * 0.5, y: 1.04, z: 0.22 }, "#4E3342", 11, false);
    addLine3D(queue, cam, { x: (ux + phoneX) * 0.5, y: 1.04, z: 0.22 }, { x: phoneX, y: phoneY, z: phoneZ }, "#D9B39A", 7, false);
    // 3D Smartphone
    addBox(queue, cam, phoneX, phoneY, phoneZ, 0.16, 0.025, 0.095, stage === 3 ? "#121112" : "#F7F3EE", { stroke: "#4E3342", lineWidth: 1.2 });

    // Right Arm performing mid-air micro-gesture inside glasses camera cone
    const gestureOsc = stage === 3 ? Math.sin(nowMs * 0.005) * 0.09 : 0;
    const handX = lerp(ux + 0.32, ux + 0.62, anim.handRaise);
    const handY = lerp(1.06, 1.32, anim.handRaise) + gestureOsc;
    const handZ = -0.18;
    addLine3D(queue, cam, { x: ux + 0.04, y: 1.30 + breath, z: uz - 0.24 }, { x: ux + 0.26, y: 1.12, z: -0.26 }, "#4E3342", 11, false);
    addLine3D(queue, cam, { x: ux + 0.26, y: 1.12, z: -0.26 }, { x: handX, y: handY, z: handZ }, "#D9B39A", 7, false);
    addBox(queue, cam, handX, handY, handZ, 0.075, 0.07, 0.055, "#D9B39A");

    // Camera FOV cone + Floating 3D Spatial Keypad in Stage 3
    if (stage === 3) {
      const eyePt = { x: ux + 0.13, y: 1.56 + breath, z: uz };
      addLine3D(queue, cam, eyePt, { x: handX + 0.16, y: handY + 0.18, z: handZ + 0.18 }, "rgba(150,116,134,0.55)", 1.2, true);
      addLine3D(queue, cam, eyePt, { x: handX + 0.16, y: handY - 0.18, z: handZ - 0.18 }, "rgba(150,116,134,0.55)", 1.2, true);

      const activeKey = Math.floor(nowMs / 650) % 9;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const idx = r * 3 + c;
          const kx = ux + 0.72;
          const ky = 1.48 - r * 0.14;
          const kz = -0.34 + c * 0.14;
          const focused = idx === activeKey;
          addBox(queue, cam, kx, ky, kz, 0.03, 0.095, 0.095, focused ? "#4E3342" : "#F1E8ED", {
            unlit: true,
            alpha: focused ? 0.96 : 0.65,
            stroke: "#4E3342"
          });
        }
      }
    }

    /* 4. Zero-Knowledge Proof 192B Packet Arc (Stage 4) */
    if (stage === 4) {
      const p0 = { x: phoneX, y: phoneY + 0.08, z: phoneZ };
      const p1 = { x: (phoneX + atmX) * 0.5, y: 1.88, z: 0.0 };
      const p2 = { x: atmX - 0.30, y: 1.46, z: 0.0 };
      let prev = p0;
      for (let i = 1; i <= 14; i++) {
        const u = i / 14;
        const pt = {
          x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * p1.x + u * u * p2.x,
          y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * p1.y + u * u * p2.y,
          z: 0
        };
        addLine3D(queue, cam, prev, pt, "rgba(31,110,83,0.65)", 1.8, true);
        prev = pt;
      }
      const t = anim.zkProgress;
      const pkt = {
        x: (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x,
        y: (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y,
        z: 0
      };
      addBox(queue, cam, pkt.x, pkt.y, pkt.z, 0.13, 0.09, 0.09, "#1F6E53", { unlit: true, stroke: "#F7F3EE", lineWidth: 1.5 });
    }

    /* 5. Bystander Figure standing 1.0 m away */
    const bx = -1.92;
    const bz = -0.56;
    addBox(queue, cam, bx, 0.44, bz - 0.09, 0.14, 0.72, 0.13, "#9C9296");
    addBox(queue, cam, bx, 0.44, bz + 0.09, 0.14, 0.72, 0.13, "#9C9296");
    addBox(queue, cam, bx, 1.08, bz, 0.25, 0.56, 0.38, "#B4AAA6");
    addBox(queue, cam, bx, 1.52, bz, 0.22, 0.24, 0.21, "#CBC2BC");

    // Sort back-to-front (highest depth first)
    queue.sort(function (a, b) { return b.depth - a.depth; });

    queue.forEach(function (item) {
      if (item.type === "poly") {
        ctx.save();
        if (item.alpha !== undefined) ctx.globalAlpha = item.alpha;
        ctx.beginPath();
        ctx.moveTo(item.pts[0].x, item.pts[0].y);
        for (let i = 1; i < item.pts.length; i++) ctx.lineTo(item.pts[i].x, item.pts[i].y);
        ctx.closePath();
        ctx.fillStyle = item.fill;
        ctx.fill();
        if (item.stroke) {
          ctx.strokeStyle = item.stroke;
          ctx.lineWidth = item.lineWidth;
          ctx.stroke();
        }
        ctx.restore();
      } else if (item.type === "line") {
        ctx.save();
        ctx.beginPath();
        if (item.dashed) ctx.setLineDash([5, 5]);
        ctx.moveTo(item.a.x, item.a.y);
        ctx.lineTo(item.b.x, item.b.y);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.lineWidth;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.restore();
      } else if (item.type === "path") {
        ctx.save();
        ctx.globalAlpha = item.alpha;
        ctx.beginPath();
        ctx.moveTo(item.pts[0].x, item.pts[0].y);
        for (let i = 1; i < item.pts.length; i++) ctx.lineTo(item.pts[i].x, item.pts[i].y);
        ctx.strokeStyle = item.color;
        ctx.lineWidth = item.lineWidth;
        ctx.stroke();
        ctx.restore();
      }
    });

    /* Contextual Callout Labels (non-overlapping vertical offsets) */
    drawCallout(cam, { x: bx, y: 1.76, z: bz }, "ORANG SEBELAH (1,0 m)", "0 dB kebocoran audio", "light");
    drawCallout(cam, { x: ux, y: 2.04, z: uz }, "BONE-CONDUCTION", "Audio spasial privat", "plum");
    if (stage === 1) {
      drawCallout(cam, { x: atmX, y: 2.12, z: 0 }, "ATM-SMD-04 · SCREEN A", "Siap deteksi NFC", "light");
    } else if (stage === 2) {
      drawCallout(cam, { x: atmX, y: 2.12, z: 0 }, "ATM-SMD-04 · SCREEN B", "Layar publik disembunyikan", "dark");
    } else if (stage === 3) {
      drawCallout(cam, { x: ux + 0.72, y: 1.12, z: -0.35 }, "KEYPAD SPASIAL 3D", "Mikro-gestur offline", "plum");
      drawCallout(cam, { x: atmX, y: 2.12, z: 0 }, "PRIVACY MODE", "Input dialihkan ke HP", "dark");
    } else if (stage === 4) {
      drawCallout(cam, { x: (phoneX + atmX) * 0.5, y: 2.08, z: 0 }, "BUKTI zk-SNARK (192 B)", "0 bit PIN / saldo dikirim", "emerald");
    } else if (stage === 5) {
      drawCallout(cam, { x: atmX, y: 2.12, z: 0 }, "SCREEN C · VERIFIED", "Uang keluar di slot", "emerald");
    }

    // Minimal corner HUD watermark for essay proposal captures
    ctx.save();
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.fillStyle = "#685D62";
    ctx.textAlign = "left";
    ctx.fillText("SONIC-ZK · SIMULASI 3D · TAHAP 0" + stage + " / 05", 14, 18);
    ctx.textAlign = "right";
    ctx.fillText("DRAG: PUTAR KAMERA · SCROLL: ZOOM", width - 14, height - 12);
    ctx.restore();

    rafId = window.requestAnimationFrame(drawScene);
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

  const Scene3D = {
    init: function (canvasId, onStageChange) {
      canvas = document.getElementById(canvasId);
      onStageChangeCb = onStageChange;
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      resize();

      canvas.addEventListener("pointerdown", function (e) {
        dragging = true;
        dragStart = { x: e.clientX, y: e.clientY, yaw: targetYaw, pitch: targetPitch };
        canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      });
      canvas.addEventListener("pointermove", function (e) {
        if (!dragging || !dragStart) return;
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        targetYaw = dragStart.yaw - dx * 0.008;
        targetPitch = clamp(dragStart.pitch + dy * 0.006, 0.06, 0.85);
      });
      canvas.addEventListener("pointerup", function () {
        dragging = false;
        dragStart = null;
      });
      canvas.addEventListener("pointercancel", function () {
        dragging = false;
        dragStart = null;
      });
      canvas.addEventListener("wheel", function (e) {
        e.preventDefault();
        targetDist = clamp(targetDist + e.deltaY * 0.004, 3.6, 8.8);
      }, { passive: false });

      if (rafId) window.cancelAnimationFrame(rafId);
      lastFrameTime = 0;
      rafId = window.requestAnimationFrame(drawScene);
    },

    resize: resize,

    setStage: function (n) {
      stage = clamp(Number(n) || 1, 1, 5);
      stageElapsedMs = 0;
      if (onStageChangeCb) onStageChangeCb(stage);
    },

    getStage: function () {
      return stage;
    },

    setCamera: function (preset) {
      const p = CAM_PRESETS[preset] || CAM_PRESETS.iso;
      targetYaw = p.yaw;
      targetPitch = p.pitch;
      targetDist = p.dist;
    },

    zoomBy: function (delta) {
      targetDist = clamp(targetDist + delta, 3.6, 8.8);
    },

    setPlaying: function (val) {
      isPlaying = Boolean(val);
    },

    isPlaying: function () {
      return isPlaying;
    },

    setShowLabels: function (val) {
      showLabels = Boolean(val);
    },

    exportPng: function () {
      if (!canvas) return;
      const link = document.createElement("a");
      link.download = "sonic-zk-demo-3d-tahap-0" + stage + ".png";
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  };

  window.SonicZK.Scene3D = Scene3D;
})();
