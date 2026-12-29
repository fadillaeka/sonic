# SONIC-ZK (purwarupa frontend)

Simulasi konsep pembayaran tanpa layar untuk pengguna tunanetra. Hanya HTML, CSS, dan JavaScript tanpa backend. Harus bisa dibuka langsung dari `index.html`.

## Struktur folder
```
Sonic-ZK/
  index.html
  css/     tokens.css, layout.css, components.css
  js/      data.js, app.js, audio-engine.js, gesture-engine.js, radar-view.js,
           scene3d.js, architecture-view.js, zk-prover.js
  assets/  figma-mobile-flow.png, figma-atm-screens.png,
           sonic-zk-concept.jpg, sonic-zk-sketch.png
```

## Alur yang benar
1. Tempel HP ke NFC ATM. Layar ATM gelap, menu dikirim ke HP.
2. Kacamata konduksi tulang membacakan 3 pilihan: kiri (getaran kuat di kiri), tengah (kedua sisi sama), kanan (kuat di kanan).
3. Geser jari di depan dada untuk memilih, cubit untuk "Oke". Kamera kacamata meneruskan pilihan ke HP.
4. Verifikasi sidik jari di HP (cadangan: pola gerakan jari atau ketukan tombol saku).
5. HP mengirim bukti zero-knowledge dan nullifier sekali pakai; terminal memeriksanya dengan kunci publik bank.
6. Uang keluar tanpa menyentuh layar ATM atau mengetik PIN.

## Batasan yang harus jujur
- Semua gestur, sidik jari, NFC, dan bukti ZK adalah **simulasi**.
- Belum ada pengujian pengguna. Jangan tampilkan angka akurasi, latensi, atau kebocoran seolah hasil uji.
- Kebocoran suara konduksi tulang masih ada dan perlu diukur.
