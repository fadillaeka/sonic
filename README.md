# SONIC-ZK (Early Concept)

Purwarupa **konsep awal (*early concept*)** berbentuk simulasi aplikasi web interaktif untuk **SONIC-ZK** (*Screenless Acoustic-AR & Zero-Knowledge Payments*): gagasan integrasi audio spasial *bone-conduction*, pemrosesan mikro-gestur *Edge-AI* lokal di smartphone, dan bukti kriptografis *Zero-Knowledge* guna menjaga privasi transaksi finansial penyandang netra di terminal pembayaran publik (POS/ATM layar sentuh datar).

Repositori ini dirancang sebagai **simulasi pembuktian konsep (*proof-of-concept*)** pendukung proposal essai — bukan aplikasi perbankan produksi. Seluruh modul berjalan **100% lokal di browser** tanpa dependensi eksternal maupun *build step*.

- **Demo Langsung (GitHub Pages):** https://rifsan.github.io/Sonic-ZK/
- **Repositori:** https://github.com/Rifsan/Sonic-ZK

## Batasan Konsep Awal (Early Concept Scope)

| Komponen | Disimulasikan di Browser (Saat Ini) | Tahap Implementasi Lanjutan |
| :--- | :--- | :--- |
| **Audio Spasial 3D** | Web Audio API *stereo panning*, `speechSynthesis`, dan uji mode 1 m | Perangkat *bone-conduction* fisik dengan HRTF penuh |
| **Mikro-Gestur & EEG** | Visualisasi 21 titik tangan, kontrol tombol/keyboard, dan slider beban EEG | Kamera micro-ToF, model AI lokal NPU smartphone, dan headband EEG non-invasif |
| **Zero-Knowledge Proof** | Simulasi 3 *constraint* berbasis SHA-256 dengan pemisahan *witness* vs *payload* publik | Sirkuit Groth16 / PLONK nyata dan verifier *on-chain* |
| **Terminal ATM & NFC** | Layar virtual Screen A / B / C dan *handshake challenge nonce* lokal | Komunikasi NFC ISO/IEC 14443 / BLE fallback pada terminal POS/ATM fisik |

## Fitur Utama

- **Simulasi Dual-Device (Selaras Desain Figma)**
  - *Smartphone Companion* (5 layar): `01 Ready to Tap`, `02 Accessibility & Security`, `03 Active Private Session` (layar gelap, timer terenkripsi, animasi waveform audio), `04 Zero-Knowledge Authorization`, dan `05 Audio Receipt`.
  - *Terminal ATM / POS Publik* (`ATM-SMD-04`): `Screen A (Idle)`, `Screen B (Privacy Mode)`, dan `Screen C (Cash Dispense)`.
  - Tersedia tombol **Demo Otomatis** untuk menjalankan alur lengkap dari *tap NFC* hingga verifikasi akhir.
- **Audio Spasial 3D & Uji Privasi Publik**
  - Mesin Web Audio API binaural/stereo (`StereoPannerNode` + `speechSynthesis` Bahasa Indonesia) dengan pemetaan *azimuth* kiri/kanan dan *pitch* (Hz).
  - *Dual-Perspective Mode*: bandingkan sudut pandang **Pengguna Netra** (*bone-conduction*) dengan **Orang Sebelah (1 m)** (*0 dB leak*, waveform datar, label tersembunyi).
  - *Mode Uji Netra (Eyes-Free)*, *Kontras Tinggi WCAG AAA*, dan slider beban kognitif **EEG** (otomatis beralih ke *earcon* ringkas di atas 75%).
- **Edge-AI Mikro-Gestur & Haptik**
  - Simulasi kerangka tangan 21 titik dalam kerucut kamera kacamata, kontrol navigasi keyboard (`Panah`, `Spasi`, `Backspace`, `Enter`), dan indikator array 4 aktuator haptik.
- **Verifikator Zero-Knowledge (`zk-SNARK` Simulasi)**
  - Berbasis SHA-256 (`crypto.subtle.digest` dengan fallback pure-JS untuk `file://`).
  - Memeriksa 3 constraint (`Auth_PIN_Constraint`, `Solvency_Range_Constraint`, `Nullifier_Freshness_Constraint`) serta memisahkan *Private Witness* dan *Payload Publik* (`192 byte`, `0 bit` PIN/saldo/PII terekspos).
  - Mencakup skenario **Uji Saldo Kurang** (`Rp 2.500.000` terhadap saldo privat `Rp 1.250.000`) untuk membuktikan penolakan tanpa membocorkan saldo asli.
- **Demo Animasi 3D Interaktif**
  - Proyeksi perspektif 3D murni berbasis Canvas yang memperagakan pengguna berkacamata *bone-conduction*, tongkat putih, tap NFC smartphone, *keypad* spasial 3D, terminal `ATM-SMD-04`, paket `192 B ZKP`, dan figur orang sebelah (`1,0 m`).
  - Mendukung putar kamera (*drag*), *zoom*, 4 preset sudut pandang, timeline 5 tahap (*Putar/Jeda*), toggle label, dan tombol **Unduh Bukti PNG** untuk lampiran proposal essai.
- **Tutorial, Arsitektur, Riset & Audit ZK**
  - Tab **Tutorial** berisi 5 langkah pengujian terstruktur dengan tombol lompat langsung ke kondisi terkait di tab *Simulasi*.
  - Tab **Arsitektur** menyajikan diagram alur *Split-Compute* 4 lapis beserta referensi gambar desain.
  - Tab **Riset** merangkum matriks gap terhadap *Slide Rule (2008)* & *BrailleTouch (2012)*, perbandingan *Non-Invasive BCI*, dan sumber utama (Akanda dkk. USENIX Security 2025, WHO, World Bank, Android On-Device AI).
  - Tab **Audit ZK** mencatat riwayat transaksi anonim (*nullifier hash*, ukuran bukti, status) dengan fitur ekspor JSON.

## Struktur Direktori

```text
.
├── index.html
├── assets/
│   ├── figma-atm-screens.png
│   ├── figma-mobile-flow.png
│   ├── sonic-zk-concept.jpg
│   └── sonic-zk-sketch.png
├── css/
│   ├── tokens.css
│   ├── layout.css
│   └── components.css
└── js/
    ├── data.js
    ├── audio-engine.js
    ├── zk-prover.js
    ├── gesture-engine.js
    ├── radar-view.js
    ├── scene3d.js
    ├── architecture-view.js
    └── app.js
```

## Menjalankan Secara Lokal

1. **Langsung di browser:** buka file `index.html` di Chrome/Edge/Firefox (aman dijalankan via `file://`).
2. **Melalui server lokal (disarankan untuk pengujian):**
   ```bash
   python -m http.server 8765
   ```
   Lalu buka `http://localhost:8765/`.

## Catatan Pengujian Cepat

- **PIN demo dompet privat:** `2580` (tersedia juga di panel bantuan penguji pada tab *Simulasi* beserta tombol uji PIN salah `9999`).
- **Kontrol keyboard (tab *Simulasi*):** `Panah` (navigasi), `Spasi` (*Air Pinch*), `Backspace` (hapus 1 digit), `Enter` (kirim bukti Zero-Knowledge).

## Referensi Utama

- Akanda, M. M. R. R., Lacy, A., & Saxena, N. (2025). *SoK: Inaccessible & Insecure: An Exposition of Authentication Challenges Faced by Blind and Visually Impaired Users*. USENIX Security Symposium 2025.
- World Health Organization (WHO). *World Report on Vision*.
- World Bank Group. *Disability Inclusion Overview*.
- Android Developers. *Use a local model (Android Studio / On-Device AI)*.
