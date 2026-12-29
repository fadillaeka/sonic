Baca README.md dulu, lalu perbaiki proyek SONIC-ZK ini. Ubah file yang sudah ada, pertahankan desain, warna, dan tab yang ada. Tetap tanpa backend dan tanpa framework. Kerjakan berurutan.

## 0. Alur final (utamakan ini jika berbeda dengan nomor lain)
1. Tempel HP ke ATM, seperti tap kartu tol. Layar ATM gelap dan ATM mengirim daftar menu ke HP.
2. HP membacakan menu lewat kacamata konduksi tulang di pelipis, satu per satu dalam 3 posisi:
   - "Seratus ribu": getaran/suara lebih kuat di kiri (kiri 100%, kanan 15%)
   - "Tiga ratus ribu": sama kuat di kiri dan kanan (100% dan 100%)
   - "Lima ratus ribu": lebih kuat di kanan (kiri 15%, kanan 100%)
3. Pengguna menggerakkan jari di depan dada: geser kiri, tengah, atau kanan untuk memilih, lalu cubit untuk "Oke". Kamera kacamata membaca gerakan dan meneruskannya ke HP.
4. HP mengucapkan ulang pilihan, pengguna verifikasi dengan sidik jari di HP sendiri.
5. HP mengirim bukti persetujuan (zero-knowledge) ke ATM. PIN, saldo, dan identitas tidak dikirim.
6. Uang keluar. Pengguna tidak menyentuh layar ATM dan tidak mengetik PIN di tempat umum.

Untuk web: gunakan Web Audio dengan dua GainNode (kiri dan kanan) dan ChannelMergerNode agar persentase di atas tepat. speechSynthesis tidak bisa digeser kiri/kanan, jadi putar bunyi penanda arah dulu, baru ucapkan nominalnya. Tambahkan dua batang indikator "getaran kiri" dan "getaran kanan" di layar supaya juri bisa melihat bedanya.

## 1. Menu 3 arah menggantikan keypad PIN (paling penting)
- Di layar ponsel 03, tampilkan 3 tombol: kiri Rp100.000, tengah Rp300.000, kanan Rp500.000.
- Geser kiri/atas/kanan yang sudah ada diubah menjadi: tombol Kiri, Tengah, Kanan untuk menyorot pilihan, dan Air Pinch untuk konfirmasi. Tambahkan tombol "Tengah" di panel gestur; hapus Atas, Bawah, Hold, dan Double-Pinch.
- Saat pilihan disorot, bacakan nominalnya dengan panning stereo sesuai arah.
- Ganti keypad 0-9 (SPATIAL_KEYPAD di data.js) dan titik PIN dengan 3 node arah, termasuk di radar-view.js.
- Nominal yang dipilih dipakai di struk, ATM Screen C, saldo, dan Audit.
- Keyboard: Panah Kiri, Bawah, Kanan = kiri, tengah, kanan. Spasi = cubit.
- Skenario "Uji Saldo Kurang": pilihannya Rp2.000.000, Rp2.500.000, Rp3.000.000. Skenario kafe dan minimarket langsung konfirmasi nominal tetap.

## 2. Verifikasi tanpa PIN
- Setelah nominal dikonfirmasi, minta verifikasi sesuai metode di layar 02.
- Fingerprint: tombol tahan sebentar, lalu tulis "Sidik jari terverifikasi (simulasi)".
- Secret Gesture Pattern: urutan 3 geseran (contoh demo: kiri, kanan, tengah).
- Pocket Clicker: urutan 3 ketukan tombol saku.
- Hapus PIN 2580, tombol "Isi PIN Demo", dan pengisian PIN otomatis di app.js.
- Sediakan tombol "Uji Verifikasi Gagal".

## 3. Tombol saku
- Buat panel kecil dengan 3 tombol bulat bertitik taktil (kiri, tengah, kanan) yang benar-benar bisa memilih menu, dan satu tombol "Konfirmasi".

## 4. Bukti ZK (zk-prover.js)
Ganti 3 constraint menjadi:
- Credential_Valid: kredensial bank sah dan belum kedaluwarsa
- Limit_Sufficient: batas transaksi >= nominal
- Device_Verified: verifikasi lokal berhasil
Nullifier tetap dicek agar tidak bisa dipakai dua kali. Payload publik hanya berisi bukti, nullifier, nominal, pedagang, dan nonce. Tandai "simulasi".

## 5. Klaim yang harus diperbaiki (semua file)
- "0 dB", "0 dB LEAK", "kebal shoulder-surfing" menjadi "kebocoran rendah (belum diukur)".
- Hapus angka acak keyakinan gestur dan latensi, juga "18–28 ms" dan "93%+ akurasi".
- "verifier on-chain" menjadi "verifikasi dengan kunci publik bank, tanpa ledger".

## 6. Buang yang tidak ada di naskah
- Slider dan teks EEG, tabel BCI, haptik 4 aktuator, BLE fallback.
- Sumber World Bank dan Android Studio.
- Tabel perbandingan diganti dengan: Panduan audio headset kabel; Mode suara dan bantu taktil (UK Finance & RNIB, 2022); Bantuan staf atau orang asing; Dompet ponsel/QRIS dengan pembaca layar; SONIC-ZK. Kolom: keluaran privat, masukan privat, PIN ke terminal, keterbatasan.

## 7. Sesuaikan teks lain
Perbarui Demo Otomatis, Tutorial, Arsitektur, keterangan Demo 3D, dan log agar mengikuti alur baru.

## 8. Tombol Left, Center, Right di layar 02 adalah tes suara
Ini bukan pengaturan arah audio, melainkan latihan supaya pengguna mengenali bedanya suara kiri, tengah, dan kanan.
- Ganti judul "SPATIAL AUDIO DIRECTION" menjadi "TES ARAH SUARA".
- Saat ditekan, putar bunyi hanya dari arah itu (memakai perbandingan kiri/kanan seperti di nomor 0) dan ucapkan "Ini suara kiri", "Ini suara tengah", atau "Ini suara kanan".
- Tidak ada pilihan yang tersimpan atau tombol yang tetap aktif. Sorot tombol sebentar saja saat bunyi diputar.
- Hapus preferredPanBias dan setDirectionBias di audio-engine.js serta state.spatialDirection di app.js, supaya tes ini tidak menggeser suara lain.
- Sesuaikan juga teks tutorial langkah 1.
- Tambahkan petunjuk kecil: "Gunakan headphone stereo untuk mencoba".

## Cek sebelum selesai
- Buka index.html, tidak ada error di console.
- Alur berhasil: NFC, pilih nominal, cubit, verifikasi, struk.
- Uji verifikasi gagal dan uji saldo kurang menampilkan penolakan.
- Cari kata "2580", "0 dB", dan "EEG": tidak boleh tersisa.
