/* ==========================================================================
   SONIC-ZK Client-Side Zero-Knowledge Proof Simulator (Groth16-style)
   Uses Web Crypto SHA-256 with pure-JS deterministic fallback for file://
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

(function () {
  "use strict";

  const spentNullifiers = new Set();

  /* Deterministic pure-JS FNV/SHA-style fallback if crypto.subtle is unavailable */
  function fallbackHashHex(input) {
    const seeds = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const h = seeds.slice();
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      for (let j = 0; j < 8; j++) {
        h[j] = Math.imul(h[j] ^ ((ch + i * 31 + j * 17) >>> 0), 0x01000193) >>> 0;
        h[j] = ((h[j] << 7) | (h[j] >>> 25)) >>> 0;
      }
    }
    return h.map(function (v) {
      return v.toString(16).padStart(8, "0");
    }).join("");
  }

  async function sha256Hex(message) {
    try {
      if (window.crypto && window.crypto.subtle && typeof TextEncoder !== "undefined") {
        const bytes = new TextEncoder().encode(message);
        const digest = await window.crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(digest))
          .map(function (b) { return b.toString(16).padStart(2, "0"); })
          .join("");
      }
    } catch (_) {}
    return fallbackHashHex(message);
  }

  function makeNonceHex(len) {
    const chars = "0123456789abcdef";
    let out = "";
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * 16)];
    }
    return "0x" + out;
  }

  const ZKProver = {
    createChallenge: function (merchantId, amount) {
      return {
        merchant_id: merchantId,
        amount_idr: amount,
        challenge_nonce: makeNonceHex(16),
        timestamp: new Date().toISOString(),
        protocol: "SONIC-ZK/Groth16-Sim-v1"
      };
    },

    resetNullifiers: function () {
      spentNullifiers.clear();
    },

    generateProof: async function (params) {
      const start = performance.now();

      const credentialValid = params.credentialValid !== false;
      const deviceVerified = params.deviceVerified !== false;
      const salt = String(params.salt || "sonic-zk-vault-salt-v1");
      const balance = Number(params.balance) || 0;
      const amount = Number(params.amount) || 0;
      const merchantId = String(params.merchantId || "ATM-SMD-04");
      const nonce = String(params.nonce || makeNonceHex(12));

      /* Compute cryptographic commitments (SHA-256) */
      const credentialCommitment = await sha256Hex("CRED|" + (credentialValid ? "valid" : "invalid") + "|" + salt);
      const balanceCommitment = await sha256Hex("LIMIT|" + balance + "|" + salt);
      const nullifierHash = "0x" + (await sha256Hex("NULL|" + merchantId + "|" + nonce + "|" + salt)).slice(0, 32);

      /* Evaluate the 3 zk-SNARK Arithmetic Constraints (Simulasi) */
      const limitSufficient = (balance - amount) >= 0;
      const nullifierFresh = !spentNullifiers.has(nullifierHash);
      const verified = credentialValid && limitSufficient && deviceVerified && nullifierFresh;

      /* Synthesize Groth16-style proof elements */
      const piA = "0x" + (await sha256Hex("PI_A|" + credentialCommitment + "|" + nonce)).slice(0, 40);
      const piB = "0x" + (await sha256Hex("PI_B|" + balanceCommitment + "|" + amount)).slice(0, 40);
      const piC = "0x" + (await sha256Hex("PI_C|" + piA + "|" + piB + "|" + nullifierHash)).slice(0, 40);

      /* Subtle async delay to represent real local NPU proving time */
      await new Promise(function (resolve) { setTimeout(resolve, 260); });
      const provingTimeMs = Math.max(48, Math.round(performance.now() - start));

      if (verified) {
        spentNullifiers.add(nullifierHash);
      }

      const constraints = [
        {
          id: "Credential_Valid",
          label: "Credential_Valid (simulasi)",
          expression: "Kredensial bank sah dan belum kedaluwarsa",
          passed: credentialValid,
          detail: credentialValid
            ? "Kredensial bank sah dan aktif tanpa mengirim identitas ke ATM."
            : "Kredensial bank tidak valid atau kedaluwarsa."
        },
        {
          id: "Limit_Sufficient",
          label: "Limit_Sufficient (simulasi)",
          expression: "batasTransaksi >= nominal",
          passed: limitSufficient,
          detail: limitSufficient
            ? "Batas transaksi mencukupi secara privat (saldo asli tersembunyi)."
            : "Batas/saldo tidak mencukupi (nominal saldo tetap rahasia)."
        },
        {
          id: "Device_Verified",
          label: "Device_Verified (simulasi)",
          expression: "Verifikasi lokal di HP berhasil && nullifier belum terpakai",
          passed: deviceVerified && nullifierFresh,
          detail: !deviceVerified
            ? "Verifikasi lokal (sidik jari/gestur/saku) gagal."
            : !nullifierFresh
              ? "Nullifier sudah pernah dipakai."
              : "Verifikasi lokal berhasil & nullifier unik."
        }
      ];

      /* STRICTLY SEPARATED PAYLOADS */
      const privateWitness = {
        credential_status: credentialValid ? "valid (tetap di HP)" : "invalid",
        wallet_balance_idr: balance,
        local_verification: deviceVerified ? "verified (sidik jari/gestur/saku)" : "failed",
        vault_salt: salt,
        note: "TIDAK PERNAH meninggalkan smartphone pengguna (simulasi)."
      };

      const publicPayload = {
        simulation: true,
        nominal_idr: amount,
        pedagang: merchantId,
        nonce: nonce,
        nullifier: nullifierHash,
        bukti: {
          pi_a: piA.slice(0, 18) + "...",
          pi_b: piB.slice(0, 18) + "...",
          pi_c: piC.slice(0, 18) + "..."
        }
      };

      return {
        verified: verified,
        provingTimeMs: provingTimeMs,
        proofSizeBytes: 192,
        nullifierHash: nullifierHash,
        pinCommitment: "0x" + credentialCommitment.slice(0, 20) + "...",
        balanceCommitment: "0x" + balanceCommitment.slice(0, 20) + "...",
        proofTuple: { pi_a: piA, pi_b: piB, pi_c: piC },
        constraints: constraints,
        privateWitness: privateWitness,
        publicPayload: publicPayload,
        timestamp: new Date().toISOString()
      };
    }
  };

  window.SonicZK.ZKProver = ZKProver;
})();
