/* ==========================================================================
   SONIC-ZK Application Controller
   Paired Mobile (01–05), ATM (A–C), 3D Demo, Tutorial, Workbench & Audit
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  const state = {
    activeTab: "simulasi",
    scenarioId: "atm-withdraw",
    mobileScreen: 1,
    atmScreen: "A",
    authMethod: "fingerprint",
    sessionSeconds: 0,
    sessionTimerId: null,
    isProving: false,
    autoDemoActive: false,
    perspective: "user",
    eyesFree: false,
    highContrast: false,
    focusedIndex: 1,
    selectedDir: "center",
    selectedAmount: 500000,
    atmStep: "service", // "service" | "amount"
    amountConfirmed: false,
    localVerified: false,
    forceVerifyFail: false,
    gestureSeq: [],
    pocketSeq: [],
    walletBalance: 1250000,
    activeChallenge: null,
    lastProof: null,
    auditLog: []
  };

  function formatIDR(amount) {
    return "Rp " + Number(amount || 0).toLocaleString("id-ID");
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return m + ":" + s;
  }

  function shortNullifier(hex) {
    if (!hex) return "7B4C…92E1";
    const clean = String(hex).replace(/^0x/i, "").toUpperCase();
    return clean.slice(0, 4) + "…" + clean.slice(-4);
  }

  function getScenario() {
    const list = window.SonicZK.DATA.SCENARIOS;
    return list.find(function (s) { return s.id === state.scenarioId; }) || list[0];
  }

  function getAuthMeta() {
    const list = window.SonicZK.DATA.AUTH_METHODS;
    return list.find(function (a) { return a.id === state.authMethod; }) || list[0];
  }

  function announce(text) {
    const live = document.getElementById("aria-announcer");
    if (live) {
      live.textContent = "";
      window.setTimeout(function () { live.textContent = text; }, 25);
    }
  }

  function appendEventLog(tag, message, kind) {
    const ul = document.getElementById("sim-event-log");
    if (!ul) return;
    const timeStr = new Date().toTimeString().slice(0, 8);
    const li = document.createElement("li");
    const cls = kind === "zk" ? "log-zk" : (kind === "warn" ? "log-warn" : (kind === "err" ? "log-err" : "log-audio"));
    li.innerHTML =
      '<span class="log-time">' + timeStr + '</span>' +
      '<span class="' + cls + '">[' + tag + ']</span>' +
      '<span>' + message + '</span>';
    ul.prepend(li);
    while (ul.children.length > 18) ul.removeChild(ul.lastChild);
  }

  /* ----------------------------------------------------------------------
     Session Timer (Mobile Screen 03)
     ---------------------------------------------------------------------- */
  function startSessionTimer() {
    stopSessionTimer();
    state.sessionSeconds = 0;
    const el = document.getElementById("session-timer-text");
    if (el) el.textContent = "00:00 • ENCRYPTED";
    state.sessionTimerId = window.setInterval(function () {
      state.sessionSeconds += 1;
      if (el) el.textContent = formatTimer(state.sessionSeconds) + " • ENCRYPTED";
    }, 1000);
  }

  function stopSessionTimer() {
    if (state.sessionTimerId) {
      window.clearInterval(state.sessionTimerId);
      state.sessionTimerId = null;
    }
  }

  /* ----------------------------------------------------------------------
     Tab Navigation
     ---------------------------------------------------------------------- */
  function switchTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll(".nav-tab").forEach(function (btn) {
      btn.setAttribute("aria-selected", String(btn.getAttribute("data-tab") === tabId));
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.classList.toggle("is-active", panel.id === "panel-" + tabId);
    });

    if (tabId === "simulasi") {
      window.requestAnimationFrame(function () {
        window.SonicZK.RadarView.resize();
        window.SonicZK.GestureEngine.resize();
      });
    } else if (tabId === "demo3d" && window.SonicZK.Scene3D) {
      window.requestAnimationFrame(function () {
        window.SonicZK.Scene3D.resize();
      });
    } else if (tabId === "audit") {
      renderAuditView();
    }
  }

  /* ----------------------------------------------------------------------
     Mobile (01–05) & ATM (A–C) Screen Switching
     ---------------------------------------------------------------------- */
  function setDevices(mobileNum, atmCode) {
    state.mobileScreen = mobileNum;
    state.atmScreen = atmCode;

    document.querySelectorAll(".phone-screen").forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-mobile-screen") === String(mobileNum));
    });
    document.querySelectorAll("[data-jump-mobile]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-jump-mobile") === String(mobileNum)));
    });

    document.querySelectorAll(".atm-screen").forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-atm-screen") === atmCode);
    });
    document.querySelectorAll("[data-jump-atm]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-jump-atm") === atmCode));
    });

    if (mobileNum === 3) {
      window.requestAnimationFrame(function () {
        window.SonicZK.RadarView.resizeWaveform();
      });
    }
  }

  function setPerspective(mode) {
    state.perspective = mode === "bystander" ? "bystander" : "user";
    window.SonicZK.AudioEngine.setPerspective(state.perspective);
    document.querySelectorAll("[data-perspective]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-perspective") === state.perspective));
    });
    const simPanel = document.getElementById("panel-simulasi");
    if (simPanel) simPanel.classList.toggle("is-bystander", state.perspective === "bystander");
    window.SonicZK.RadarView.setState({ perspective: state.perspective });
    renderReceiptAndDispense();
    appendEventLog(
      "PRIVASI",
      state.perspective === "bystander"
        ? "Sudut pandang Orang Sebelah (1 m): audio UI dibisukan (0 dB)."
        : "Sudut pandang Pengguna Netra: audio bone-conduction aktif.",
      state.perspective === "bystander" ? "warn" : "audio"
    );
  }

  function getMenuAmounts() {
    const sc = getScenario();
    if (sc.id === "insufficient-balance") return [2000000, 2500000, 3000000];
    return [100000, 300000, 500000];
  }

  function updateVibrationBars(dir) {
    const leftBar = document.getElementById("vib-bar-left");
    const rightBar = document.getElementById("vib-bar-right");
    const leftPct = document.getElementById("vib-pct-left");
    const rightPct = document.getElementById("vib-pct-right");
    let l = 0;
    let r = 0;
    if (dir === "left") { l = 100; r = 15; }
    else if (dir === "center") { l = 100; r = 100; }
    else if (dir === "right") { l = 15; r = 100; }
    if (leftBar) leftBar.style.width = l + "%";
    if (rightBar) rightBar.style.width = r + "%";
    if (leftPct) leftPct.textContent = l + "%";
    if (rightPct) rightPct.textContent = r + "%";
  }

  function renderScenarioContext() {
    const sc = getScenario();
    const atmLabel = sc.merchantId + " • SONIC-ZK ENABLED";
    document.querySelectorAll(".js-atm-id-full").forEach(function (el) { el.textContent = atmLabel; });
    document.querySelectorAll(".js-atm-id").forEach(function (el) { el.textContent = sc.merchantId + " • SONIC-ZK"; });

    const amounts = getMenuAmounts();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    const isServiceStep = sc.id === "atm-withdraw" && state.atmStep === "service";
    const displayAmt = isFixed ? sc.amount : (state.selectedAmount || amounts[state.focusedIndex] || sc.amount);

    const ctxMerchant = document.getElementById("ctx-merchant");
    const ctxAmount = document.getElementById("ctx-amount");
    const ctxBalance = document.getElementById("ctx-balance");
    if (ctxMerchant) ctxMerchant.textContent = sc.merchantId;
    if (ctxAmount) ctxAmount.textContent = formatIDR(displayAmt);
    if (ctxBalance) ctxBalance.textContent = formatIDR(state.walletBalance);

    const m03Menu = document.getElementById("m03-dir-menu");
    if (m03Menu) {
      m03Menu.style.display = "grid";
      m03Menu.style.gridTemplateColumns = isFixed ? "repeat(2, 1fr)" : "repeat(3, 1fr)";
      const choices = m03Menu.querySelectorAll(".m-dir-choice");
      choices.forEach(function (btn, idx) {
        const posEl = btn.querySelector(".m-dir-choice-pos");
        const amtEl = btn.querySelector(".m-dir-choice-amt");
        if (isFixed) {
          if (idx === 1) {
            btn.style.display = "none";
          } else {
            btn.style.display = "flex";
            if (posEl) posEl.textContent = idx === 0 ? "Kiri" : "Kanan";
            if (amtEl) amtEl.textContent = idx === 0 ? "Batal" : "Bayar";
          }
        } else if (isServiceStep) {
          btn.style.display = "flex";
          if (posEl) posEl.textContent = idx === 0 ? "Kiri" : (idx === 1 ? "Tengah" : "Kanan");
          if (amtEl) amtEl.textContent = idx === 0 ? "Tarik Tunai" : (idx === 1 ? "Cek Saldo" : "Transfer");
        } else {
          btn.style.display = "flex";
          if (posEl) posEl.textContent = idx === 0 ? "Kiri" : (idx === 1 ? "Tengah" : "Kanan");
          if (amtEl && amounts[idx]) amtEl.textContent = formatIDR(amounts[idx]);
        }
        btn.classList.toggle("is-focused", idx === state.focusedIndex);
        btn.classList.toggle("is-confirmed", state.amountConfirmed && idx === state.focusedIndex);
      });
    }
    const fixedInfo = document.getElementById("m03-fixed-info");
    if (fixedInfo) {
      fixedInfo.style.display = isFixed ? "block" : "none";
      if (isFixed) {
        fixedInfo.innerHTML = "Tagihan kasir: <strong>" + formatIDR(sc.amount) + "</strong> — Pilih Kanan untuk Bayar, atau Kiri untuk Batal.";
      }
    }

    const authCta = document.getElementById("m03-auth-cta");
    if (authCta) authCta.textContent = getAuthMeta().cta;

    const rAmt = document.getElementById("receipt-amount");
    const rTitle = document.getElementById("receipt-title");
    const rSub = document.getElementById("receipt-sub");
    if (rAmt && !state.lastProof) rAmt.textContent = formatIDR(displayAmt);
    if (rTitle && !state.lastProof) rTitle.textContent = sc.receiptTitle;
    if (rSub && !state.lastProof) rSub.textContent = sc.receiptSub;
  }

  function renderPreferencesUI() {
    document.querySelectorAll(".m-auth-row").forEach(function (row) {
      row.setAttribute("aria-checked", String(row.getAttribute("data-auth") === state.authMethod));
    });
    const authLabel = document.getElementById("m03-auth-badge");
    if (authLabel) authLabel.textContent = getAuthMeta().label.toUpperCase();
  }

  function renderReceiptAndDispense() {
    const sc = getScenario();
    const proof = state.lastProof;
    const isOk = proof ? proof.verified : true;
    const nullifier = shortNullifier(proof ? proof.nullifierHash : "0x7B4C8891F02992E1");

    const rHeader = document.getElementById("receipt-header");
    const rBadge = document.getElementById("receipt-status-badge");
    const rAmt = document.getElementById("receipt-amount");
    const rTitle = document.getElementById("receipt-title");
    const rSub = document.getElementById("receipt-sub");
    const rZkp = document.getElementById("receipt-zkp-val");
    const rNull = document.getElementById("receipt-nullifier-val");
    const rVoice = document.getElementById("receipt-voice-val");

    if (rHeader) rHeader.classList.toggle("is-rejected", !isOk);
    if (rBadge) rBadge.textContent = isOk ? "✓ AUTHORIZED" : "✕ REJECTED PRIVATELY";
    if (rAmt) rAmt.textContent = formatIDR(proof ? proof.publicPayload.nominal_idr : state.selectedAmount);
    if (rTitle) rTitle.textContent = isOk ? sc.receiptTitle : "Authorization Declined Privately";
    if (rSub) {
      rSub.textContent = isOk
        ? sc.receiptSub
        : "Verifikasi atau batas transaksi gagal secara lokal. Data privat tetap tersembunyi.";
    }
    if (rZkp) rZkp.textContent = isOk ? "Yes" : "No";
    if (rNull) rNull.textContent = nullifier;
    if (rVoice) rVoice.textContent = state.perspective === "bystander" ? "Muted (Simulasi)" : "Yes";

    const atmC = document.getElementById("atm-screen-c");
    const atmCEye = document.getElementById("atm-c-eyebrow");
    const atmCTitle = document.getElementById("atm-c-title");
    const atmCNull = document.getElementById("atm-c-nullifier");
    const atmCState = document.getElementById("atm-c-zkp-state");
    const atmCCollect = document.getElementById("atm-c-collect");
    const atmCSlot = document.getElementById("atm-c-slot");
    const atmCReady = document.getElementById("atm-c-ready");

    if (atmC) atmC.classList.toggle("is-rejected", !isOk);
    if (atmCEye) atmCEye.textContent = isOk ? "✓ SCREEN C / AUTHORIZED" : "✕ SCREEN C / DECLINED";
    if (atmCTitle) atmCTitle.textContent = isOk ? sc.dispenseHeadline : "Declined. Try again on your device.";
    if (atmCNull) atmCNull.textContent = "NULLIFIER LOG / " + nullifier;
    if (atmCState) atmCState.textContent = isOk ? "ZKP VERIFIED" : "PROOF REJECTED";
    if (atmCCollect) atmCCollect.textContent = isOk ? ("↓ " + sc.collectLabel) : "✕ NO FUNDS DISBURSED";
    if (atmCSlot) atmCSlot.textContent = isOk ? sc.slotLabel : "SESSION CLOSED";
    if (atmCReady) atmCReady.textContent = isOk ? "COLLECTION READY" : "ZERO DATA EXPOSED";
  }

  /* ----------------------------------------------------------------------
     Workbench Rendering
     ---------------------------------------------------------------------- */
  function renderKeypad() {
    const grid = document.getElementById("spatial-keypad-grid");
    if (!grid) return;
    const sc = getScenario();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    const isServiceStep = sc.id === "atm-withdraw" && state.atmStep === "service";
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = isFixed ? "repeat(2, 1fr)" : "repeat(3, 1fr)";
    const keys = window.SonicZK.DATA.SPATIAL_KEYPAD;
    const amounts = getMenuAmounts();
    grid.innerHTML = keys.map(function (k, idx) {
      if (isFixed && idx === 1) return "";
      const classes = ["spatial-key"];
      if (idx === state.focusedIndex) classes.push("is-focused");
      const cueText = isFixed
        ? (idx === 0 ? "Batal" : "Bayar")
        : isServiceStep
          ? (idx === 0 ? "Tarik Tunai" : (idx === 1 ? "Cek Saldo" : "Transfer"))
          : formatIDR(amounts[idx] || k.amount);
      return (
        '<button type="button" class="' + classes.join(" ") + '" data-key-idx="' + idx + '" aria-label="' + k.label + ' ' + cueText + '">' +
          '<span class="key-label">' + k.label + '</span>' +
          '<span class="key-cue">' + cueText + '</span>' +
        '</button>'
      );
    }).join("");

    grid.querySelectorAll(".spatial-key").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = Number(btn.getAttribute("data-key-idx"));
        focusSpatialIndex(idx, true);
      });
    });

    window.SonicZK.RadarView.setState({
      focusedIndex: state.focusedIndex,
      perspective: state.perspective,
      eyesFree: state.eyesFree
    });
    renderScenarioContext();
  }

  function renderZkInspector() {
    const constraintBox = document.getElementById("zk-constraints-list");
    const privBox = document.getElementById("zk-private-payload");
    const pubBox = document.getElementById("zk-public-payload");
    const metaBadge = document.getElementById("zk-meta-badge");
    if (!constraintBox || !privBox || !pubBox || !metaBadge) return;

    if (!state.lastProof) {
      metaBadge.textContent = "Menunggu Bukti";
      metaBadge.className = "badge badge-plum";
      constraintBox.innerHTML = [
        ["Credential_Valid (simulasi)", "Kredensial bank sah dan belum kedaluwarsa"],
        ["Limit_Sufficient (simulasi)", "batasTransaksi >= nominal"],
        ["Device_Verified (simulasi)", "Verifikasi lokal di HP berhasil && nullifier belum terpakai"]
      ].map(function (c) {
        return (
          '<div class="constraint-row">' +
            '<div class="constraint-meta">' +
              '<span class="constraint-name">' + c[0] + '</span>' +
              '<span class="constraint-expr">' + c[1] + '</span>' +
            '</div>' +
            '<span class="badge badge-plum">PENDING</span>' +
          '</div>'
        );
      }).join("");

      privBox.textContent = JSON.stringify({
        wallet_balance_idr: state.walletBalance,
        auth_method: state.authMethod,
        local_verified: state.localVerified,
        note: "Tetap di HP pengguna (simulasi)"
      }, null, 2);

      pubBox.textContent = JSON.stringify({
        status: "Belum dikirim ke ATM/POS",
        pin_exposed: "NONE (0 bit)",
        balance_exposed: "NONE (0 bit)",
        identity_exposed: "NONE (0 bit)"
      }, null, 2);
      return;
    }

    const proof = state.lastProof;
    metaBadge.textContent = (proof.verified ? "VERIFIED" : "REJECTED") + " · " + proof.provingTimeMs + " ms · 192 B";
    metaBadge.className = "badge " + (proof.verified ? "badge-emerald" : "badge-coral");

    constraintBox.innerHTML = proof.constraints.map(function (c) {
      return (
        '<div class="constraint-row ' + (c.passed ? "is-pass" : "is-fail") + '">' +
          '<div class="constraint-meta">' +
            '<span class="constraint-name">' + c.label + '</span>' +
            '<span class="constraint-expr">' + c.expression + ' — ' + c.detail + '</span>' +
          '</div>' +
          '<span class="badge ' + (c.passed ? "badge-emerald" : "badge-coral") + '">' + (c.passed ? "PASS" : "FAIL") + '</span>' +
        '</div>'
      );
    }).join("");

    privBox.textContent = JSON.stringify(proof.privateWitness, null, 2);
    pubBox.textContent = JSON.stringify(proof.publicPayload, null, 2);
  }

  function renderTelemetry() {
    const m = window.SonicZK.GestureEngine.getMetrics();
    const gestEl = document.getElementById("tel-gesture");
    if (gestEl) gestEl.textContent = m.activeGesture;

    const walletEl = document.getElementById("private-wallet-balance");
    if (walletEl) walletEl.textContent = formatIDR(state.walletBalance);
    const ctxBal = document.getElementById("ctx-balance");
    if (ctxBal) ctxBal.textContent = formatIDR(state.walletBalance);
  }

  /* ----------------------------------------------------------------------
     Core Flow Transitions + Guided Auto Demo
     ---------------------------------------------------------------------- */
  function startNfcHandshake() {
    window.SonicZK.AudioEngine.unlock();
    const sc = getScenario();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    state.selectedAmount = sc.amount;
    state.atmStep = sc.id === "atm-withdraw" ? "service" : "amount";
    state.amountConfirmed = false;
    state.localVerified = false;
    state.forceVerifyFail = false;
    state.gestureSeq = [];
    state.pocketSeq = [];
    state.activeChallenge = window.SonicZK.ZKProver.createChallenge(sc.merchantId, sc.amount);
    state.lastProof = null;
    state.focusedIndex = isFixed ? 2 : 1;

    const vStatus = document.getElementById("m03-verify-status");
    if (vStatus) vStatus.textContent = "";
    updateVibrationBars(null);

    setDevices(3, "B");
    startSessionTimer();
    window.SonicZK.RadarView.pulseWaveform();
    window.SonicZK.AudioEngine.playNfcLock(formatIDR(sc.amount));
    appendEventLog("NFC", "Tap terdeteksi: Mobile 03 (Private Session) dan ATM Screen B aktif.", "audio");
    announce("Sesi privat aktif. Layar ATM " + sc.merchantId + " disembunyikan.");

    renderScenarioContext();
    renderKeypad();
    renderZkInspector();
  }

  async function runAutoDemo() {
    if (state.autoDemoActive || state.isProving) return;
    state.autoDemoActive = true;
    const notice = document.getElementById("sim-guide-text");
    const prevNotice = notice ? notice.textContent : "";

    switchTab("simulasi");
    setPerspective("user");
    if (notice) notice.textContent = "Demo otomatis (1/4): Tap NFC dan menyembunyikan layar ATM.";
    startNfcHandshake();
    await new Promise(function (r) { setTimeout(r, 850); });
    if (!state.autoDemoActive) return;

    if (notice) notice.textContent = "Demo otomatis (2/4): Membacakan menu 3 arah (kiri, tengah, kanan) lalu cubit (Air Pinch).";
    for (let i = 0; i < 3; i++) {
      if (!state.autoDemoActive) return;
      focusSpatialIndex(i, true);
      await new Promise(function (r) { setTimeout(r, 650); });
    }
    activateCurrentKey();
    await new Promise(function (r) { setTimeout(r, 500); });

    if (notice) notice.textContent = "Demo otomatis (3/4): Verifikasi sidik jari di HP dan mengirim bukti ZK (simulasi).";
    state.localVerified = true;
    const vStatus = document.getElementById("m03-verify-status");
    if (vStatus) vStatus.textContent = "Sidik jari terverifikasi (simulasi)";
    await submitZkTransaction(false);
    if (notice) notice.textContent = "Demo otomatis selesai (4/4): Uang keluar di ATM Screen C.";
    window.setTimeout(function () {
      if (notice && !state.autoDemoActive) notice.textContent = prevNotice;
    }, 6000);
    state.autoDemoActive = false;
  }

  function focusSpatialIndex(idx, playSound) {
    const keys = window.SonicZK.DATA.SPATIAL_KEYPAD;
    if (idx < 0 || idx >= keys.length) return;
    state.focusedIndex = idx;
    const node = keys[idx];
    const sc = getScenario();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    const isServiceStep = sc.id === "atm-withdraw" && state.atmStep === "service";
    const amounts = getMenuAmounts();
    const amt = isFixed ? sc.amount : (amounts[idx] || node.amount);
    state.selectedDir = node.dir;
    state.selectedAmount = amt;

    const spokenText = isFixed
      ? (idx === 0 ? "Kiri, Batal" : "Kanan, Bayar " + formatIDR(sc.amount))
      : isServiceStep
        ? (idx === 0 ? "Kiri, Tarik Tunai" : (idx === 1 ? "Tengah, Cek Saldo" : "Kanan, Transfer"))
        : (sc.id === "insufficient-balance" ? formatIDR(amt) : node.spoken);

    if (playSound) {
      window.SonicZK.AudioEngine.unlock();
      window.SonicZK.AudioEngine.playSpatialFocus({
        dir: node.dir,
        pan: node.pan,
        pitch: node.pitch,
        spoken: spokenText
      });
      updateVibrationBars(node.dir);
      window.SonicZK.RadarView.pulseWaveform();
    }
    renderKeypad();
  }

  function moveFocus(direction) {
    window.SonicZK.AudioEngine.unlock();
    const sc = getScenario();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    if (isFixed && direction === "center") return;

    let nextIdx = state.focusedIndex;
    if (direction === "left") nextIdx = 0;
    else if (direction === "center") nextIdx = 1;
    else if (direction === "right") nextIdx = 2;

    window.SonicZK.GestureEngine.triggerVisual(direction);
    renderTelemetry();
    focusSpatialIndex(nextIdx, true);
  }

  function activateCurrentKey() {
    window.SonicZK.AudioEngine.unlock();
    if (!state.activeChallenge) startNfcHandshake();
    const sc = getScenario();
    const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
    if (isFixed && state.focusedIndex === 0) {
      window.SonicZK.AudioEngine.playBoundaryKnock(-0.8);
      appendEventLog("GESTUR", "Kiri (Batal): transaksi dibatalkan.", "warn");
      resetSimulation();
      return;
    }
    if (sc.id === "atm-withdraw" && state.atmStep === "service") {
      state.atmStep = "amount";
      state.focusedIndex = 1;
      window.SonicZK.AudioEngine.playPinchClick(0, 560);
      appendEventLog("ATM", "Layanan dipilih. Pilih nominal (Kiri/Tengah/Kanan).", "audio");
      renderKeypad();
      return;
    }
    const keys = window.SonicZK.DATA.SPATIAL_KEYPAD;
    const node = keys[state.focusedIndex] || keys[1];
    const amounts = getMenuAmounts();
    const amt = isFixed ? sc.amount : (amounts[state.focusedIndex] || node.amount);

    state.selectedAmount = amt;
    state.amountConfirmed = true;
    if (state.activeChallenge) state.activeChallenge.amount_idr = amt;

    window.SonicZK.GestureEngine.triggerVisual("pinch");
    window.SonicZK.AudioEngine.playPinchClick(node.pan, node.pitch);
    window.SonicZK.RadarView.pulseWaveform();
    const vStatus = document.getElementById("m03-verify-status");
    if (vStatus && !state.localVerified) {
      vStatus.textContent = "Nominal " + formatIDR(amt) + " dipilih. Lanjutkan verifikasi di bawah.";
    }
    appendEventLog("GESTUR", "Air Pinch (Oke): nominal " + formatIDR(amt) + " dipilih. Lanjutkan verifikasi di HP.", "audio");
    renderKeypad();
    renderTelemetry();
    renderZkInspector();
  }

  function setChecklistStep(idx, status) {
    const row = document.getElementById("m04-row-" + idx);
    if (!row) return;
    row.classList.remove("is-pass", "is-fail");
    const icon = row.querySelector(".m-zk-icon");
    if (status === "pass") { row.classList.add("is-pass"); if (icon) icon.textContent = "✓"; }
    else if (status === "fail") { row.classList.add("is-fail"); if (icon) icon.textContent = "✕"; }
    else { if (icon) icon.textContent = "·"; }
  }

  async function submitZkTransaction(forceVerifyFail) {
    window.SonicZK.AudioEngine.unlock();
    if (state.isProving) return;
    const sc = getScenario();
    const txAmount = state.selectedAmount || sc.amount;
    if (!state.activeChallenge) {
      state.activeChallenge = window.SonicZK.ZKProver.createChallenge(sc.merchantId, txAmount);
    } else {
      state.activeChallenge.amount_idr = txAmount;
    }

    const deviceOk = !forceVerifyFail && !state.forceVerifyFail && state.localVerified;

    state.isProving = true;
    stopSessionTimer();
    setDevices(4, "B");
    setChecklistStep(1, "pending");
    setChecklistStep(2, "pending");
    setChecklistStep(3, "pending");
    const pFill = document.getElementById("m04-progress-fill");
    const pTxt = document.getElementById("m04-progress-text");
    if (pFill) pFill.style.width = "33%";
    if (pTxt) pTxt.textContent = "01 / 03";

    renderTelemetry();
    appendEventLog("ZK", "Screen 04 aktif: menyusun bukti zk-SNARK lokal (simulasi).", "zk");

    await new Promise(function (r) { setTimeout(r, 260); });
    const proof = await window.SonicZK.ZKProver.generateProof({
      credentialValid: true,
      deviceVerified: deviceOk,
      salt: window.SonicZK.DATA.DEFAULT_WALLET.salt,
      balance: state.walletBalance,
      amount: state.activeChallenge.amount_idr,
      merchantId: state.activeChallenge.merchant_id,
      nonce: state.activeChallenge.challenge_nonce
    });

    setChecklistStep(1, proof.constraints[0].passed ? "pass" : "fail");
    if (pFill) pFill.style.width = "66%";
    if (pTxt) pTxt.textContent = "02 / 03";
    await new Promise(function (r) { setTimeout(r, 260); });

    setChecklistStep(2, proof.constraints[1].passed && proof.constraints[2].passed ? "pass" : "fail");
    if (pFill) pFill.style.width = "100%";
    if (pTxt) pTxt.textContent = "03 / 03";
    await new Promise(function (r) { setTimeout(r, 240); });

    setChecklistStep(3, "pass");
    await new Promise(function (r) { setTimeout(r, 220); });

    state.lastProof = proof;
    state.isProving = false;

    if (proof.verified) {
      state.walletBalance = Math.max(0, state.walletBalance - state.activeChallenge.amount_idr);
      window.SonicZK.AudioEngine.playZkVerified();
      window.SonicZK.GestureEngine.pulseHaptics("ALL");
      appendEventLog("ZK", "VERIFIED (" + proof.provingTimeMs + " ms, 192 B). Mobile 05 dan ATM Screen C aktif.", "zk");
      announce("Bukti Zero-Knowledge terverifikasi.");
    } else {
      const failedNames = proof.constraints.filter(function (c) { return !c.passed; }).map(function (c) { return c.label; });
      const errMsg = !deviceOk
        ? "Verifikasi lokal gagal. Transaksi ditolak."
        : "Saldo atau batas tidak mencukupi. Nominal saldo asli tetap rahasia.";
      window.SonicZK.AudioEngine.playErrorBuzz(errMsg);
      appendEventLog("ZK", "REJECTED (" + failedNames.join(", ") + "). Data privat tetap rahasia.", "err");
      announce("Transaksi ditolak secara privat: " + errMsg);
    }

    state.auditLog.unshift({
      id: "TX-" + String(state.auditLog.length + 1).padStart(3, "0"),
      timestamp: new Date().toLocaleTimeString("id-ID"),
      merchantId: state.activeChallenge.merchant_id,
      amount: state.activeChallenge.amount_idr,
      nullifierShort: shortNullifier(proof.nullifierHash),
      proofSizeBytes: proof.proofSizeBytes,
      provingTimeMs: proof.provingTimeMs,
      status: proof.verified ? "VERIFIED" : "REJECTED",
      pinExposed: "0 bit",
      balanceExposed: "0 bit"
    });

    renderReceiptAndDispense();
    renderScenarioContext();
    renderZkInspector();
    renderTelemetry();
    renderAuditView();
    setDevices(5, "C");
  }

  function resetSimulation() {
    state.autoDemoActive = false;
    stopSessionTimer();
    state.isProving = false;
    state.atmStep = getScenario().id === "atm-withdraw" ? "service" : "amount";
    state.amountConfirmed = false;
    state.localVerified = false;
    state.forceVerifyFail = false;
    state.gestureSeq = [];
    state.pocketSeq = [];
    state.activeChallenge = null;
    state.lastProof = null;
    state.focusedIndex = 1;
    updateVibrationBars(null);
    setDevices(1, "A");
    renderScenarioContext();
    renderReceiptAndDispense();
    renderKeypad();
    renderZkInspector();
    renderTelemetry();
    const notice = document.getElementById("sim-guide-text");
    if (notice) notice.textContent = "Langkah cepat: klik NFC PAD untuk memulai sesi privat, atau jalankan Demo Otomatis.";
    appendEventLog("SYS", "Sesi direset ke Screen 01 dan ATM Screen A.", "audio");
  }

  /* ----------------------------------------------------------------------
     Demo 3D Controls
     ---------------------------------------------------------------------- */
  function updateScene3DCaption(stageNum) {
    const stages = window.SonicZK.DATA.SCENE3D_STAGES || [];
    const item = stages.find(function (s) { return s.stage === stageNum; }) || stages[0];
    if (!item) return;

    const titleEl = document.getElementById("scene3d-stage-title");
    const capEl = document.getElementById("scene3d-stage-caption");
    if (titleEl) titleEl.textContent = "Tahap " + item.code + " — " + item.title;
    if (capEl) capEl.textContent = item.caption;

    document.querySelectorAll("[data-3d-stage]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(Number(btn.getAttribute("data-3d-stage")) === stageNum));
    });
  }

  function renderScene3DControls() {
    const stageBar = document.getElementById("scene3d-stage-bar");
    if (!stageBar) return;
    stageBar.innerHTML = window.SonicZK.DATA.SCENE3D_STAGES.map(function (s) {
      return (
        '<button type="button" class="stage3d-btn" data-3d-stage="' + s.stage + '" aria-pressed="' + String(s.stage === 1) + '">' +
          '<span class="stage3d-code">' + s.code + '</span>' +
          '<span class="stage3d-name">' + s.title + '</span>' +
        '</button>'
      );
    }).join("");

    stageBar.querySelectorAll("[data-3d-stage]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const s = Number(btn.getAttribute("data-3d-stage"));
        window.SonicZK.Scene3D.setStage(s);
        window.SonicZK.Scene3D.setPlaying(false);
        const playBtn = document.getElementById("btn-3d-play");
        if (playBtn) {
          playBtn.setAttribute("aria-pressed", "false");
          playBtn.textContent = "Putar Animasi";
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     Tutorial View Rendering
     ---------------------------------------------------------------------- */
  function handleTutorialAction(key) {
    if (key === "open-prefs") {
      switchTab("simulasi");
      setDevices(2, "A");
    } else if (key === "start-nfc") {
      switchTab("simulasi");
      startNfcHandshake();
    } else if (key === "bystander-mode") {
      switchTab("simulasi");
      setPerspective("bystander");
    } else if (key === "auto-demo") {
      runAutoDemo();
    } else if (key === "insufficient-test") {
      const sel = document.getElementById("scenario-select");
      state.scenarioId = "insufficient-balance";
      if (sel) sel.value = state.scenarioId;
      switchTab("simulasi");
      resetSimulation();
      startNfcHandshake();
      state.localVerified = true;
      submitZkTransaction(false);
    }
  }

  function renderTutorialView() {
    const grid = document.getElementById("tutorial-steps-grid");
    if (!grid) return;
    grid.innerHTML = window.SonicZK.DATA.TUTORIAL_STEPS.map(function (step) {
      return (
        '<article class="tutorial-card">' +
          '<div class="tutorial-card-head">' +
            '<span class="tutorial-num">LANGKAH ' + step.num + '</span>' +
            '<h3 class="tutorial-title">' + step.title + '</h3>' +
          '</div>' +
          '<dl class="tutorial-dl">' +
            '<div><dt>Tujuan</dt><dd>' + step.goal + '</dd></div>' +
            '<div><dt>Langkah</dt><dd>' + step.action + '</dd></div>' +
            '<div><dt>Nilai Bukti Proposal</dt><dd>' + step.proof + '</dd></div>' +
          '</dl>' +
          '<button type="button" class="btn btn-sm btn-plum tutorial-cta" data-tutorial-action="' + step.actionKey + '">' +
            step.ctaLabel +
          '</button>' +
        '</article>'
      );
    }).join("");

    grid.querySelectorAll("[data-tutorial-action]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        handleTutorialAction(btn.getAttribute("data-tutorial-action"));
      });
    });
  }

  /* ----------------------------------------------------------------------
     Research & Audit Views
     ---------------------------------------------------------------------- */
  function renderResearchView() {
    const gapBody = document.getElementById("research-gap-tbody");
    if (gapBody) {
      gapBody.innerHTML = window.SonicZK.DATA.RESEARCH_GAP.map(function (row, idx) {
        const hi = idx === window.SonicZK.DATA.RESEARCH_GAP.length - 1;
        return (
          '<tr style="' + (hi ? 'background:var(--bg-surface-blush);font-weight:700' : '') + '">' +
            '<td>' + row.system + '</td><td>' + row.keluaranPrivat + '</td><td>' + row.masukanPrivat + '</td>' +
            '<td>' + row.pinKeTerminal + '</td><td>' + row.keterbatasan + '</td>' +
          '</tr>'
        );
      }).join("");
    }

    const citGrid = document.getElementById("citations-grid");
    if (citGrid) {
      citGrid.innerHTML = window.SonicZK.DATA.CITATIONS.map(function (c) {
        return (
          '<article class="citation-card">' +
            '<span class="citation-meta">' + c.venue + '</span>' +
            '<h3 class="citation-title">' + c.title + '</h3>' +
            '<div style="font-size:0.78rem;color:var(--text-muted)">' + c.authors + '</div>' +
            '<p class="citation-body">' + c.summary + '</p>' +
            '<a href="' + c.url + '" target="_blank" rel="noopener noreferrer" style="font-size:0.8rem;font-weight:700;margin-top:0.2rem">Buka sumber →</a>' +
          '</article>'
        );
      }).join("");
    }
  }

  function renderAuditView() {
    const total = state.auditLog.length;
    const verifiedCount = state.auditLog.filter(function (a) { return a.status === "VERIFIED"; }).length;
    const elTotal = document.getElementById("audit-total");
    const elVer = document.getElementById("audit-verified");
    const elRej = document.getElementById("audit-rejected");
    if (elTotal) elTotal.textContent = String(total);
    if (elVer) elVer.textContent = String(verifiedCount);
    if (elRej) elRej.textContent = String(total - verifiedCount);

    const tbody = document.getElementById("audit-ledger-tbody");
    const empty = document.getElementById("audit-empty");
    if (!tbody || !empty) return;
    if (total === 0) {
      tbody.innerHTML = "";
      empty.style.display = "block";
      return;
    }
    empty.style.display = "none";
    tbody.innerHTML = state.auditLog.map(function (row) {
      const badgeCls = row.status === "VERIFIED" ? "badge-emerald" : "badge-coral";
      return (
        '<tr>' +
          '<td class="mono">' + row.id + '</td>' +
          '<td class="mono">' + row.timestamp + '</td>' +
          '<td class="mono">' + row.merchantId + '</td>' +
          '<td class="mono">' + formatIDR(row.amount) + '</td>' +
          '<td class="mono">' + row.nullifierShort + '</td>' +
          '<td class="mono">' + row.proofSizeBytes + ' B / ' + row.provingTimeMs + ' ms</td>' +
          '<td><span class="badge ' + badgeCls + '">' + row.status + '</span></td>' +
          '<td class="mono" style="color:var(--accent-emerald);font-weight:700">' + row.pinExposed + ' / ' + row.balanceExposed + '</td>' +
        '</tr>'
      );
    }).join("");
  }

  function exportAuditJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      protocol: "SONIC-ZK Zero-Knowledge Audit Export",
      privacyGuarantee: "Contains zero PINs, zero account balances, zero PII.",
      records: state.auditLog
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sonic-zk-audit-ledger.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleGestureAction(action) {
    if (action === "left" || action === "center" || action === "right") {
      if (state.amountConfirmed && state.authMethod === "gesture" && !state.localVerified) {
        state.gestureSeq.push(action);
        const target = ["left", "right", "center"];
        const vStatus = document.getElementById("m03-verify-status");
        if (vStatus) vStatus.textContent = "Pola gestur: " + state.gestureSeq.join(" → ");
        window.SonicZK.GestureEngine.triggerVisual(action);
        if (state.gestureSeq.length >= 3) {
          const ok = state.gestureSeq.slice(-3).join(",") === target.join(",");
          state.localVerified = ok;
          if (vStatus) vStatus.textContent = ok ? "Pola gestur terverifikasi (simulasi)" : "Pola gestur tidak cocok";
          submitZkTransaction(!ok);
        }
        return;
      }
      moveFocus(action);
    } else if (action === "pinch") {
      activateCurrentKey();
    }
  }

  function init() {
    const sel = document.getElementById("scenario-select");
    if (sel) {
      sel.innerHTML = window.SonicZK.DATA.SCENARIOS.map(function (s) {
        return '<option value="' + s.id + '">' + s.label + ' (' + formatIDR(s.amount) + ')</option>';
      }).join("");
      sel.value = state.scenarioId;
      sel.addEventListener("change", function () {
        state.scenarioId = sel.value;
        resetSimulation();
      });
    }

    document.querySelectorAll(".nav-tab").forEach(function (btn) {
      btn.addEventListener("click", function () { switchTab(btn.getAttribute("data-tab")); });
    });
    document.querySelectorAll("[data-goto-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () { switchTab(btn.getAttribute("data-goto-tab")); });
    });

    // Screen jump pills
    document.querySelectorAll("[data-jump-mobile]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const num = Number(btn.getAttribute("data-jump-mobile"));
        const atmMap = { 1: "A", 2: "A", 3: "B", 4: "B", 5: "C" };
        if (num === 3) startSessionTimer(); else stopSessionTimer();
        if (num === 5) renderReceiptAndDispense();
        setDevices(num, atmMap[num] || state.atmScreen);
      });
    });
    document.querySelectorAll("[data-jump-atm]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const code = btn.getAttribute("data-jump-atm");
        if (code === "C") renderReceiptAndDispense();
        setDevices(state.mobileScreen, code);
      });
    });

    // Mobile & ATM interactions
    ["btn-mobile-nfc-pad", "btn-atm-nfc-pad"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", startNfcHandshake);
    });
    const btnAutoDemo = document.getElementById("btn-auto-demo");
    if (btnAutoDemo) btnAutoDemo.addEventListener("click", runAutoDemo);

    const btnTestAudio = document.getElementById("btn-m01-test-audio");
    if (btnTestAudio) {
      btnTestAudio.addEventListener("click", function () {
        window.SonicZK.AudioEngine.unlock();
        window.SonicZK.AudioEngine.playSpatialSweep();
        appendEventLog("AUDIO", "Uji sapuan audio spasial (kiri ke kanan).", "audio");
      });
    }
    const btnOpenPrefs = document.getElementById("btn-open-prefs");
    if (btnOpenPrefs) btnOpenPrefs.addEventListener("click", function () { setDevices(2, state.atmScreen); });

    document.querySelectorAll(".m-auth-row").forEach(function (row) {
      row.addEventListener("click", function () {
        state.authMethod = row.getAttribute("data-auth");
        renderPreferencesUI();
        renderScenarioContext();
        appendEventLog("PREF", "Metode autentikasi: " + getAuthMeta().label + ".", "audio");
      });
    });
    document.querySelectorAll(".m-dir-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dir = btn.getAttribute("data-dir");
        window.SonicZK.AudioEngine.unlock();
        window.SonicZK.AudioEngine.playDirectionCue(dir);
        document.querySelectorAll(".m-dir-btn").forEach(function (b) {
          b.setAttribute("aria-pressed", "false");
        });
        btn.setAttribute("aria-pressed", "true");
        appendEventLog("AUDIO", "Tes arah suara: " + dir.toUpperCase() + ".", "audio");
      });
    });
    const btnSavePrefs = document.getElementById("btn-m02-save");
    if (btnSavePrefs) {
      btnSavePrefs.addEventListener("click", function () {
        window.SonicZK.AudioEngine.unlock();
        window.SonicZK.AudioEngine.playPinchClick(0, 620);
        appendEventLog("PREF", "Preferensi disimpan (" + getAuthMeta().label + ").", "zk");
        setDevices(1, "A");
      });
    }

    document.querySelectorAll("#m03-dir-menu .m-dir-choice").forEach(function (btn, idx) {
      btn.addEventListener("click", function () {
        focusSpatialIndex(idx, true);
      });
    });

    const btnM03Auth = document.getElementById("btn-m03-authorize");
    if (btnM03Auth) {
      btnM03Auth.addEventListener("click", function () {
        const sc = getScenario();
        const vStatus = document.getElementById("m03-verify-status");
        if (sc.id === "atm-withdraw" && state.atmStep === "service") {
          activateCurrentKey();
          if (vStatus) vStatus.textContent = "Pilih nominal dulu, lalu verifikasi di sini.";
          return;
        }
        state.forceVerifyFail = false;
        state.localVerified = true;
        if (state.authMethod === "fingerprint") {
          if (vStatus) vStatus.textContent = "Sidik jari terverifikasi (simulasi)";
        } else if (state.authMethod === "gesture") {
          if (vStatus) vStatus.textContent = "Pola gestur (kiri-kanan-tengah) terverifikasi (simulasi)";
        } else {
          if (vStatus) vStatus.textContent = "Urutan tombol saku terverifikasi (simulasi)";
        }
        submitZkTransaction(false);
      });
    }
    const btnTestFail = document.getElementById("btn-test-verify-fail");
    if (btnTestFail) {
      btnTestFail.addEventListener("click", function () {
        const vStatus = document.getElementById("m03-verify-status");
        if (vStatus) vStatus.textContent = "Verifikasi gagal (simulasi)";
        state.forceVerifyFail = true;
        state.localVerified = false;
        submitZkTransaction(true);
      });
    }
    const btnM03Cancel = document.getElementById("btn-m03-cancel");
    if (btnM03Cancel) {
      btnM03Cancel.addEventListener("click", function () {
        window.SonicZK.AudioEngine.playBoundaryKnock(0);
        appendEventLog("SYS", "Transaksi dibatalkan dari Screen 03.", "warn");
        resetSimulation();
      });
    }
    const btnM05Done = document.getElementById("btn-m05-done");
    if (btnM05Done) btnM05Done.addEventListener("click", resetSimulation);

    // Topbar Audio & Contrast toggles
    const btnAudio = document.getElementById("btn-toggle-audio");
    if (btnAudio) {
      btnAudio.addEventListener("click", function () {
        const next = !window.SonicZK.AudioEngine.isEnabled();
        window.SonicZK.AudioEngine.setEnabled(next);
        btnAudio.setAttribute("aria-pressed", String(next));
        btnAudio.textContent = next ? "Audio 3D: Aktif" : "Audio 3D: Nonaktif";
        if (next) window.SonicZK.AudioEngine.playSpatialSweep();
      });
    }
    const btnContrast = document.getElementById("btn-toggle-contrast");
    if (btnContrast) {
      btnContrast.addEventListener("click", function () {
        state.highContrast = !state.highContrast;
        document.documentElement.setAttribute("data-theme", state.highContrast ? "high-contrast" : "");
        btnContrast.setAttribute("aria-pressed", String(state.highContrast));
        btnContrast.textContent = state.highContrast ? "Kontras AAA: Aktif" : "Kontras Tinggi";
      });
    }

    // Dual-perspective Bystander 1m
    document.querySelectorAll("[data-perspective]").forEach(function (btn) {
      btn.addEventListener("click", function () { setPerspective(btn.getAttribute("data-perspective")); });
    });

    // Eyes-Free mode
    const btnEyesFree = document.getElementById("btn-eyes-free");
    if (btnEyesFree) {
      btnEyesFree.addEventListener("click", function () {
        state.eyesFree = !state.eyesFree;
        btnEyesFree.setAttribute("aria-pressed", String(state.eyesFree));
        btnEyesFree.textContent = state.eyesFree ? "Mode Uji Netra: Aktif" : "Mode Uji Netra";
        const simPanel = document.getElementById("panel-simulasi");
        if (simPanel) simPanel.classList.toggle("eyes-free-active", state.eyesFree);
        window.SonicZK.RadarView.setState({ eyesFree: state.eyesFree });
      });
    }

    const btnReset = document.getElementById("btn-sim-reset");
    if (btnReset) btnReset.addEventListener("click", resetSimulation);
    const btnRestoreBal = document.getElementById("btn-restore-balance");
    if (btnRestoreBal) {
      btnRestoreBal.addEventListener("click", function () {
        state.walletBalance = window.SonicZK.DATA.DEFAULT_WALLET.privateBalance;
        window.SonicZK.ZKProver.resetNullifiers();
        appendEventLog("WALLET", "Saldo simulasi dipulihkan ke Rp 1.250.000.", "zk");
        renderTelemetry();
        renderZkInspector();
      });
    }

    document.querySelectorAll("[data-gesture]").forEach(function (btn) {
      btn.addEventListener("click", function () { handleGestureAction(btn.getAttribute("data-gesture")); });
    });

    document.querySelectorAll("[data-pocket]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const dir = btn.getAttribute("data-pocket");
        document.querySelectorAll("[data-pocket]").forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        moveFocus(dir);
      });
    });
    const btnPocketConfirm = document.getElementById("btn-pocket-confirm");
    if (btnPocketConfirm) {
      btnPocketConfirm.addEventListener("click", function () {
        if (!state.amountConfirmed) {
          activateCurrentKey();
        } else {
          state.localVerified = true;
          const vStatus = document.getElementById("m03-verify-status");
          if (vStatus) vStatus.textContent = "Tombol saku terverifikasi (simulasi)";
          submitZkTransaction(false);
        }
      });
    }

    // Demo 3D bindings
    const btn3dPlay = document.getElementById("btn-3d-play");
    if (btn3dPlay) {
      btn3dPlay.addEventListener("click", function () {
        const next = !window.SonicZK.Scene3D.isPlaying();
        window.SonicZK.Scene3D.setPlaying(next);
        btn3dPlay.setAttribute("aria-pressed", String(next));
        btn3dPlay.textContent = next ? "Jeda Animasi" : "Putar Animasi";
      });
    }
    const btn3dLabels = document.getElementById("btn-3d-labels");
    if (btn3dLabels) {
      btn3dLabels.addEventListener("click", function () {
        const next = btn3dLabels.getAttribute("aria-pressed") !== "true";
        btn3dLabels.setAttribute("aria-pressed", String(next));
        btn3dLabels.textContent = next ? "Label: Tampil" : "Label: Sembunyi";
        window.SonicZK.Scene3D.setShowLabels(next);
      });
    }
    const btn3dExport = document.getElementById("btn-3d-export");
    if (btn3dExport) btn3dExport.addEventListener("click", function () { window.SonicZK.Scene3D.exportPng(); });

    const btn3dZoomIn = document.getElementById("btn-3d-zoom-in");
    if (btn3dZoomIn) btn3dZoomIn.addEventListener("click", function () { window.SonicZK.Scene3D.zoomBy(-0.55); });
    const btn3dZoomOut = document.getElementById("btn-3d-zoom-out");
    if (btn3dZoomOut) btn3dZoomOut.addEventListener("click", function () { window.SonicZK.Scene3D.zoomBy(0.55); });

    document.querySelectorAll("[data-3d-cam]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const preset = btn.getAttribute("data-3d-cam");
        window.SonicZK.Scene3D.setCamera(preset);
        document.querySelectorAll("[data-3d-cam]").forEach(function (b) {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-3d-cam") === preset));
        });
      });
    });

    const btnExport = document.getElementById("btn-export-audit");
    if (btnExport) btnExport.addEventListener("click", exportAuditJson);
    const btnClearAudit = document.getElementById("btn-clear-audit");
    if (btnClearAudit) {
      btnClearAudit.addEventListener("click", function () {
        state.auditLog = [];
        renderAuditView();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (state.activeTab !== "simulasi") return;
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") { e.preventDefault(); moveFocus("left"); }
      else if (e.key === "ArrowDown") { e.preventDefault(); moveFocus("center"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); moveFocus("right"); }
      else if (e.key === " " || e.code === "Space") { e.preventDefault(); activateCurrentKey(); }
    });

    // Init modules
    window.SonicZK.ArchitectureView.init();
    window.SonicZK.RadarView.init("radar-canvas", function (idx) {
      const sc = getScenario();
      const isFixed = sc.id === "cafe-public" || sc.id === "minimarket";
      if (isFixed && idx === 1) return;
      focusSpatialIndex(idx, true);
    });
    window.SonicZK.RadarView.initWaveform("session-waveform-canvas");
    window.SonicZK.GestureEngine.init("gesture-canvas", handleGestureAction);
    renderScene3DControls();
    window.SonicZK.Scene3D.init("scene3d-canvas", updateScene3DCaption);
    updateScene3DCaption(1);

    window.addEventListener("resize", function () {
      window.SonicZK.RadarView.resize();
      window.SonicZK.GestureEngine.resize();
      window.SonicZK.Scene3D.resize();
    });

    renderTutorialView();
    renderPreferencesUI();
    renderScenarioContext();
    renderReceiptAndDispense();
    renderResearchView();
    renderKeypad();
    renderZkInspector();
    renderTelemetry();
    renderAuditView();
    setDevices(1, "A");
    appendEventLog("SYS", "Sesi simulasi siap. Pilih NFC PAD atau Demo Otomatis.", "audio");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
