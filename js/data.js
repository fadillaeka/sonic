/* ==========================================================================
   SONIC-ZK Static Data Registry
   Scenarios (Default: ATM-SMD-04 Rp 500.000), Auth Methods, Spatial Keypad
   ========================================================================== */

window.SonicZK = window.SonicZK || {};

window.SonicZK.DATA = {
  DEFAULT_WALLET: {
    privateBalance: 1250000,
    didCommitment: "did:zk:0x94a7...e31f",
    salt: "sonic-zk-vault-salt-v1"
  },

  AUTH_METHODS: [
    { id: "fingerprint", label: "Phone Fingerprint",        cta: "Tahan untuk Verifikasi Sidik Jari" },
    { id: "gesture",     label: "Secret Gesture Pattern",   cta: "Uji Pola Gestur (Kiri-Kanan-Tengah)" },
    { id: "clicker",     label: "Pocket Clicker Sequence",  cta: "Gunakan Panel Tombol Saku" }
  ],

  SPATIAL_DIRECTIONS: {
    left:   { label: "Left",   pan: -0.82, freq: 440, spoken: "Ini suara kiri" },
    center: { label: "Center", pan:  0.00, freq: 560, spoken: "Ini suara tengah" },
    right:  { label: "Right",  pan:  0.82, freq: 700, spoken: "Ini suara kanan" }
  },

  SCENARIOS: [
    {
      id: "atm-withdraw",
      label: "ATM-SMD-04 — Tarik Tunai Nirlayar",
      merchantId: "ATM-SMD-04",
      terminalType: "ATM Kiosk Contactless (Screen A/B/C)",
      amount: 500000,
      receiptTitle: "Cash Withdrawal Authorized",
      receiptSub: "Collect your cash from the ATM slot.",
      dispenseHeadline: "Verified. Take your cash below.",
      collectLabel: "COLLECT CASH",
      slotLabel: "CASH SLOT",
      location: "Bilik ATM terbuka (orang sebelah ±1,0 m)",
      ambientNoiseDb: 54,
      description: "Alur utama sesuai desain Figma: Tap Smartphone → Privacy Mode → ZKP Handshake → Cash Dispense."
    },
    {
      id: "cafe-public",
      label: "Kafe Publik — Kopi & Roti",
      merchantId: "POS-KOPI-SENJA-042",
      terminalType: "POS Layar Sentuh Datar (Flat-Glass)",
      amount: 45000,
      receiptTitle: "Payment Authorized",
      receiptSub: "Receipt delivered privately via eyewear.",
      dispenseHeadline: "Verified. Payment complete.",
      collectLabel: "TRANSACTION COMPLETE",
      slotLabel: "POS RECEIPT",
      location: "Ruang publik padat (antrean ±0,8 m)",
      ambientNoiseDb: 62,
      description: "Pembayaran kasir kafe nominal tetap tanpa menyentuh layar terminal publik."
    },
    {
      id: "minimarket",
      label: "Minimarket — Belanja Harian",
      merchantId: "POS-SEGAR-MART-209",
      terminalType: "Self-Checkout Kiosk Flat-Glass",
      amount: 128500,
      receiptTitle: "Checkout Authorized",
      receiptSub: "Collect your items from the bagging area.",
      dispenseHeadline: "Verified. Take your receipt.",
      collectLabel: "CHECKOUT COMPLETE",
      slotLabel: "SELF-CHECKOUT",
      location: "Area kasir mandiri ramai",
      ambientNoiseDb: 68,
      description: "Transaksi cepat nominal tetap dengan konfirmasi cubit (Air Pinch)."
    },
    {
      id: "insufficient-balance",
      label: "Uji Saldo Kurang — Proteksi Solvabilitas ZK",
      merchantId: "ATM-ELEKTRONIK-007",
      terminalType: "ATM Kiosk Nilai Tinggi",
      amount: 2500000,
      receiptTitle: "Authorization Declined Privately",
      receiptSub: "Balance proof failed without exposing your actual balance.",
      dispenseHeadline: "Declined. Please retry.",
      collectLabel: "NO CASH DISPENSED",
      slotLabel: "SESSION LOCKED",
      location: "Kasir / ATM uji penolakan privat",
      ambientNoiseDb: 59,
      description: "Uji penolakan: saldo Rp 1.250.000 tidak mencukupi Rp 2.500.000, saldo asli tetap rahasia."
    }
  ],

  SCENE3D_STAGES: [
    {
      stage: 1,
      code: "01",
      title: "Siap Tap NFC",
      caption: "Pengguna berdiri di depan ATM-SMD-04 (Screen A). Kacamata bone-conduction dan tongkat putih tetap siaga; orang di sebelah berjarak 1,0 m."
    },
    {
      stage: 2,
      code: "02",
      title: "Handshake NFC & Mode Privasi",
      caption: "Smartphone didekatkan ke pad NFC. Terminal otomatis berpindah ke Screen B (layar gelap) sehingga nominal dan input tidak tampil di ruang publik."
    },
    {
      stage: 3,
      code: "03",
      title: "Menu Audio 3 Arah & Gestur Dada",
      caption: "Kacamata membacakan 3 pilihan nominal (kiri, tengah, kanan). Pengguna menggeser jari di depan dada dan mencubit untuk Oke; kebocoran rendah (belum diukur)."
    },
    {
      stage: 4,
      code: "04",
      title: "Verifikasi Lokal & Bukti ZK (Simulasi)",
      caption: "Pengguna verifikasi sidik jari di HP sendiri, lalu HP mengirim bukti zero-knowledge (192 byte) dan nullifier ke ATM. PIN, saldo, dan identitas tidak dikirim."
    },
    {
      stage: 5,
      code: "05",
      title: "Verifikasi & Pencairan Tunai",
      caption: "Terminal memvalidasi bukti dengan kunci publik bank (tanpa ledger) dan menampilkan Screen C. Uang keluar di slot penarikan."
    }
  ],

  TUTORIAL_STEPS: [
    {
      num: "01",
      title: "Pilih Metode Verifikasi & Tes Arah Suara",
      goal: "Menentukan metode verifikasi lokal di HP dan mengenali perbedaan suara kiri, tengah, dan kanan.",
      action: "Buka layar 02 pada smartphone, pilih metode verifikasi (Fingerprint / Secret Gesture / Pocket Clicker), lalu tekan tombol Left, Center, atau Right untuk tes arah suara (gunakan headphone stereo).",
      proof: "Menunjukkan antarmuka menyesuaikan kebutuhan pengguna tanpa bergantung pada layar sentuh ATM.",
      ctaLabel: "Praktikkan: Layar 02",
      actionKey: "open-prefs"
    },
    {
      num: "02",
      title: "Tap NFC & Sembunyikan Layar ATM",
      goal: "Memindahkan seluruh proses input sensitif dari terminal publik ke perangkat pribadi.",
      action: "Klik NFC PAD pada ponsel atau ATM Screen A. Amati perpindahan otomatis ke Mobile 03 (menu 3 arah) dan ATM Screen B (Privacy Mode).",
      proof: "Mengatasi ketiadaan penanda taktil dan mencegah orang di belakang mengintip layar ATM.",
      ctaLabel: "Praktikkan: Tap NFC",
      actionKey: "start-nfc"
    },
    {
      num: "03",
      title: "Pilih Nominal 3 Arah & Mode Tanpa Lihat",
      goal: "Memilih nominal lewat audio konduksi tulang kiri/tengah/kanan dan gestur jari di depan dada.",
      action: "Gunakan tombol Kiri/Tengah/Kanan (atau Panah Kiri/Bawah/Kanan) untuk menyorot Rp100.000, Rp300.000, atau Rp500.000, lalu tekan Air Pinch (Spasi). Beralih ke Orang Sebelah (1 m) untuk simulasi perspektif pengamat.",
      proof: "Menjawab dilema aksesibilitas vs privasi pada riset Akanda dkk. (2025) dengan kebocoran rendah (belum diukur).",
      ctaLabel: "Praktikkan: Mode Orang Sebelah",
      actionKey: "bystander-mode"
    },
    {
      num: "04",
      title: "Verifikasi Lokal & Bukti Zero-Knowledge",
      goal: "Membuktikan persetujuan dan batas transaksi tanpa mengirim PIN, saldo, atau identitas ke ATM.",
      action: "Setelah cubit untuk konfirmasi nominal, selesaikan verifikasi di HP (tahan sidik jari / pola gestur / tombol saku). Amati layar 04 hingga tampil layar 05 dan ATM Screen C.",
      proof: "Inspektor sirkuit menampilkan bukti simulasi 192 byte (Credential_Valid, Limit_Sufficient, Device_Verified).",
      ctaLabel: "Praktikkan: Demo Otomatis",
      actionKey: "auto-demo"
    },
    {
      num: "05",
      title: "Uji Saldo Kurang & Unduh Bukti Audit",
      goal: "Memastikan penolakan transaksi tetap menjaga kerahasiaan saldo pengguna.",
      action: "Pilih skenario Uji Saldo Kurang (Rp2.000.000 / Rp2.500.000 / Rp3.000.000), jalankan otorisasi, lalu buka tab Audit ZK untuk mengekspor log anonim berformat JSON.",
      proof: "Limit_Sufficient bernilai FAIL sementara saldo asli tidak dikirim ke terminal publik.",
      ctaLabel: "Praktikkan: Uji Saldo Kurang",
      actionKey: "insufficient-test"
    }
  ],

  SPATIAL_KEYPAD: [
    { id: "left",   dir: "left",   label: "Kiri",   amount: 100000, spoken: "Seratus ribu",    pan: -0.82, pitch: 440, x: -0.72, y: 0.00, elev: "Kiri (100% / 15%)",   haptic: "L" },
    { id: "center", dir: "center", label: "Tengah", amount: 300000, spoken: "Tiga ratus ribu", pan:  0.00, pitch: 560, x:  0.00, y: 0.00, elev: "Tengah (100% / 100%)", haptic: "C" },
    { id: "right",  dir: "right",  label: "Kanan",  amount: 500000, spoken: "Lima ratus ribu", pan:  0.82, pitch: 700, x:  0.72, y: 0.00, elev: "Kanan (15% / 100%)",  haptic: "R" }
  ],

  ARCHITECTURE_LAYERS: [
    {
      id: "wearable",
      num: "LAYER 01",
      title: "Wearable Acoustic-AR & Haptik",
      badge: "Sensory Substitution",
      color: "#4E3342",
      summary: "Kacamata konduksi tulang di pelipis membacakan menu 3 arah (kiri, tengah, kanan), kamera kacamata membaca gestur jari di depan dada, serta Pocket Clicker sebagai kontrol cadangan.",
      specs: [
        { k: "Audio Output", v: "Konduksi tulang kiri/tengah/kanan (kebocoran rendah, belum diukur)" },
        { k: "Keamanan Telinga", v: "Open-Ear (suara lalu lintas tetap terdengar)" },
        { k: "Kontrol Sekunder", v: "Pocket Clicker + Secret Gesture Pattern" }
      ]
    },
    {
      id: "edge-ai",
      num: "LAYER 02",
      title: "Pemrosesan Lokal Smartphone",
      badge: "Split-Compute Offline",
      color: "#6B4C5E",
      summary: "Smartphone memproses gestur jari dari kamera kacamata secara lokal dan melakukan verifikasi sidik jari di HP sendiri tanpa mengirim video atau biometrik ke luar.",
      specs: [
        { k: "Inferensi Gestur", v: "Pelacakan tangan lokal (simulasi di web)" },
        { k: "Jalur Audio Spasial", v: "Web Audio GainNode kiri/kanan + ChannelMergerNode" },
        { k: "Privasi Frame", v: "100% lokal di perangkat pengguna" }
      ]
    },
    {
      id: "zk-wallet",
      num: "LAYER 03",
      title: "Dompet Kriptografis zk-SNARK (Simulasi)",
      badge: "Privacy Proof",
      color: "#1F6E53",
      summary: "Menyimpan kredensial bank dan batas transaksi sebagai Private Witness. Prover lokal menyusun bukti Zero-Knowledge (Credential_Valid, Limit_Sufficient, Device_Verified).",
      specs: [
        { k: "Protokol Bukti", v: "zk-SNARK (simulasi)" },
        { k: "Private Witness", v: "Kredensial bank, batas transaksi, verifikasi lokal" },
        { k: "Nullifier", v: "Hash unik sekali pakai anti-replay" },
        { k: "Verifikasi", v: "Verifikasi dengan kunci publik bank, tanpa ledger" }
      ]
    },
    {
      id: "pos-verifier",
      num: "LAYER 04",
      title: "Terminal ATM / POS Nirlayar (A / B / C)",
      badge: "Public Verifier",
      color: "#A83E2B",
      summary: "Terminal publik berpindah otomatis dari Screen A (Idle / Tap to Begin) → Screen B (Privacy Mode / layar gelap) → Screen C (Cash Dispense / Verified) tanpa pengguna menyentuh layar ATM.",
      specs: [
        { k: "Screen A · Idle", v: "NFC Pad 01 siap mendeteksi smartphone" },
        { k: "Screen B · Privacy", v: "Input terminal dimatikan (layar gelap)" },
        { k: "Screen C · Dispense", v: "Verifikasi kunci publik bank & keluar uang" },
        { k: "Privasi Publik", v: "Kebocoran rendah (belum diukur)" }
      ]
    }
  ],

  RESEARCH_GAP: [
    {
      system: "Panduan audio headset kabel",
      keluaranPrivat: "Ya (terbatas kabel)",
      masukanPrivat: "Tidak (tetap sentuh ATM)",
      pinKeTerminal: "Ya (diketik di ATM)",
      keterbatasan: "Harus colok headset ke ATM; masih mengetik PIN di tempat umum."
    },
    {
      system: "Mode suara dan bantu taktil (UK Finance & RNIB, 2022)",
      keluaranPrivat: "Parsial (headset)",
      masukanPrivat: "Tidak (keypad ATM)",
      pinKeTerminal: "Ya (diketik di ATM)",
      keterbatasan: "Bergantung pada tombol fisik ATM yang makin jarang di terminal layar datar."
    },
    {
      system: "Bantuan staf atau orang asing",
      keluaranPrivat: "Tidak",
      masukanPrivat: "Tidak",
      pinKeTerminal: "Ya (dibagikan ke orang lain)",
      keterbatasan: "Risiko kebocoran PIN, saldo, dan hilangnya kemandirian."
    },
    {
      system: "Dompet ponsel/QRIS dengan pembaca layar",
      keluaranPrivat: "Parsial (speaker/earbud)",
      masukanPrivat: "Ya (di ponsel)",
      pinKeTerminal: "Tidak (identitas/akun tetap tercatat)",
      keterbatasan: "Layar ponsel masih bisa diintip dan butuh menyentuh antarmuka visual."
    },
    {
      system: "SONIC-ZK",
      keluaranPrivat: "Ya (konduksi tulang, kebocoran rendah belum diukur)",
      masukanPrivat: "Ya (gestur dada + sidik jari di HP)",
      pinKeTerminal: "Tidak (hanya bukti ZK & nullifier)",
      keterbatasan: "Purwarupa simulasi; kebocoran audio dan akurasi gestur belum diuji ke pengguna."
    }
  ],

  CITATIONS: [
    {
      id: "akanda-2025",
      title: "SoK: Inaccessible & Insecure: An Exposition of Authentication Challenges Faced by Blind and Visually Impaired Users",
      authors: "Akanda, M. M. R. R., Lacy, A., & Saxena, N. (2025)",
      venue: "USENIX Security Symposium 2025",
      url: "https://www.usenix.org/conference/usenixsecurity25/presentation/akanda",
      summary: "Memetakan dilema aksesibilitas vs privasi (accessibility vs. privacy dilemma) pada autentikasi penyandang netra di ruang publik dan antarmuka modern."
    },
    {
      id: "who-vision",
      title: "World Report on Vision",
      authors: "World Health Organization (WHO)",
      venue: "WHO Global Publication",
      url: "https://www.who.int/publications/i/item/world-report-on-vision",
      summary: "Mencatat sedikitnya 2,2 miliar jiwa di seluruh dunia hidup dengan gangguan penglihatan jarak dekat atau jauh."
    }
  ]
};
