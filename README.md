# MyClass

Aplikasi pengelolaan satu kelas berbahasa Indonesia: absensi, kas, jadwal pelajaran, piket, tugas, pengumuman, dan laporan. Logo SVG original memakai bentuk buku yang menyusun huruf M, dengan titik amber sebagai simbol anggota kelas.

## Menjalankan lokal

Memerlukan **Node.js 24 atau lebih baru** (SQLite bawaan Node) dan npm. Tidak memerlukan akun cloud atau database eksternal.

```powershell
cd D:\MyClass
npm ci
Copy-Item .env.example .env
npm run seed
npm start
```

Buka **http://localhost:3000**. `npm run seed` hanya dijalankan sekali pada database kosong; jika sudah berisi pengguna, perintah sengaja ditolak. Database demo lokal sudah dibuat saat implementasi, sehingga cukup `npm start` untuk mencobanya di workspace ini.

Untuk pengembangan dengan restart otomatis: `npm run dev`. Hentikan server dengan Ctrl+C. Jika port diubah, sesuaikan `PORT` dan `APP_ORIGIN` bersamaan. Gunakan URL yang sama persis dengan `APP_ORIGIN` ketika membuka aplikasi karena validasi Origin melindungi permintaan perubahan data.

### Akun demo fiktif

Semua akun berikut memakai sandi **`MyClassDemo!2026`**. Nama, transaksi, jadwal, dan catatan di seed merupakan data fiktif.

| Email                   | Peran       |
| ----------------------- | ----------- |
| sekretaris@myclass.demo | Sekretaris  |
| bendahara@myclass.demo  | Bendahara   |
| ketua@myclass.demo      | Ketua kelas |
| siswa@myclass.demo      | Siswa       |

Terdapat 12 anggota fiktif; empat di atas mewakili seluruh peran. Tombol pengisian akun demo hanya muncul ketika database memiliki penanda demo.

## Fitur dan akses

| Modul        | Perilaku                                                                                                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ringkasan    | Jumlah anggota, ringkasan kehadiran hari ini, saldo, pelajaran, tugas, piket, pengumuman                                                                                                                                                           |
| Absensi      | Sekretaris mengisi/mengedit per tanggal; semua mulai Hadir. Sakit/Izin memiliki catatan dan surat opsional. Rekap bulanan, persentase, peringatan mulai 3 Sakit/Alpa. Peran lain hanya melihat catatan kehadirannya sendiri.                       |
| Kas          | Bendahara mencatat pemasukan, pengeluaran dengan nota wajib, periode iuran dan pembayaran parsial. Pembayaran otomatis masuk buku kas; kelebihan pembayaran ditolak secara atomik. Kalkulator patungan tersedia untuk semua.                       |
| Transparansi | Semua anggota melihat saldo, arus kas dan nota pengeluaran. Daftar pembayaran dan total sisa iuran siswa lain hanya tersedia untuk bendahara; peran lain menerima pembayaran miliknya sendiri. Keterangan iuran publik tidak berisi nama pembayar. |
| Pelajaran    | Sekretaris menambah/menghapus jadwal per hari, jam, guru dan perlengkapan. Jadwal dapat disusun ulang dengan menghapus lalu menambahkan entri pengganti.                                                                                           |
| Piket        | Sekretaris membagi petugas mingguan; ceklis harian dapat diubah sekretaris atau petugas yang bersangkutan. Tanggal harus sesuai hari tugas.                                                                                                        |
| Tugas        | Ketua/sekretaris membuat dan menghapus tugas individu/kelompok beserta tenggat. Setiap pengguna hanya mengubah progres pribadinya.                                                                                                                 |
| Pengumuman   | Ketua menerbitkan, menyematkan, dan menghapus pengumuman. Semua anggota dapat membacanya.                                                                                                                                                          |
| Laporan      | Sekretaris mengekspor rekap absensi, bendahara mengekspor arus kas ke PDF, CSV, atau XLSX; rentang bebas dengan pintasan minggu/bulan/semester. Surat dan catatan kesehatan tidak ikut ekspor.                                                     |
| Persetujuan  | Ketua mencatat peninjauan rentang laporan. Ini merupakan catatan persetujuan, bukan pembekuan data; perubahan berikutnya tetap masuk audit.                                                                                                        |
| Audit        | Login, unggah/akses bukti, perubahan data, persetujuan, dan ekspor tercatat. Ketua melihat 200 aktivitas terbaru tanpa detail sensitif. Trigger database menolak UPDATE/DELETE pada audit.                                                         |
| Profil       | Informasi peran dan penggantian sandi. Mengganti sandi mencabut semua sesi pengguna.                                                                                                                                                               |

## Arsitektur dan perlindungan data

- **Express 5**, JavaScript browser tanpa proses build, dan **SQLite** persisten di `data/myclass.sqlite`. Foreign key, WAL, query berparameter, serta transaksi untuk perubahan terkait dipakai di server.
- Validasi Zod pada setiap mutasi: enum peran/status, tanggal, waktu, nominal integer positif, panjang teks, dan hubungan data. Pembatasan peran berlaku di API, bukan hanya visibilitas tombol.
- Kata sandi di-hash dengan `scrypt` dan salt acak. Token sesi acak 256-bit hanya berada dalam cookie HttpOnly/SameSite=Strict; hash token tersimpan di database. Sesi kedaluwarsa setelah 8 jam. Percobaan login gagal dibatasi 8 kali per kombinasi alamat klien/email selama 15 menit.
- Mutasi memerlukan Origin yang cocok serta token CSRF sesi (kecuali login, yang tetap memerlukan Origin). Helmet mengatur header keamanan dan CSP. Teks pengguna di-escape saat dirender; ekspor CSV melindungi sel berawalan formula.
- Bukti hanya PNG/JPEG, maksimal 5 MB, diperiksa signature isinya. Nama asli tidak disimpan. Berkas berada di `data/private` dengan ID acak, **di luar public** dan hanya dikirim melalui endpoint terautentikasi. Surat medis hanya untuk sekretaris, termasuk jika URL diketahui; nota belum tertaut transaksi tidak terbuka ke anggota lain.
- Semua pengurus diperlakukan sebagai anggota kelas juga. Tidak ada pendaftaran publik atau pemilihan peran dari browser.
- UI memakai palet #2563EB, #F8FAFC, #0F172A, #F59E0B, #10B981, #EF4444, #DBEAFE, #E2E8F0. Logo tersedia di `public/logo.svg`; tidak memerlukan font, gambar, atau CDN eksternal.

### Database nyata tanpa demo

Pilih `DATA_DIR` baru di `.env`, lalu buat setiap pengguna melalui CLI. Jangan jalankan seed untuk data nyata. Siswa memerlukan akun sendiri untuk memiliki absensi/iuran/progres pribadi.

```powershell
$env:NEW_USER_PASSWORD = 'GantiDenganSandiUnikYangPanjang'
npm run user -- "Nama Sekretaris" sekretaris@sekolah.id sekretaris 1
Remove-Item Env:NEW_USER_PASSWORD
```

Peran yang diterima: `sekretaris`, `bendahara`, `ketua`, `siswa`; nomor absen dan email harus unik. Akun tidak dapat mengubah perannya sendiri. Untuk pemulihan sandi yang terlupa, diperlukan pengelolaan database oleh operator tepercaya; reset melalui email belum disediakan.

### Pengoperasian dan pencadangan

Aplikasi ini siap dijalankan lokal sebagai **satu instance untuk satu kelas**. Untuk layanan internet, sediakan HTTPS reverse proxy, set `NODE_ENV=production`, `APP_ORIGIN=https://domain-anda`, dan `COOKIE_SECURE=true`, serta batasi akses direktori data pada akun OS server. Aplikasi menolak konfigurasi production tanpa HTTPS/cookie aman. Jangan menggunakan akun demo untuk data siswa nyata.

SQLite dan bukti disimpan di volume persisten yang sama. Cadangkan **seluruh DATA_DIR** saat server berhenti agar database dan bukti konsisten; pulihkan seluruh direktori ke DATA_DIR yang sama dan jalankan kembali server. Jangan mengekspos direktori backup atau data sebagai static web. Tentukan masa simpan surat kesehatan bersama sekolah/operator sebelum mengisi data nyata. Enkripsi disk/backup bergantung pada infrastruktur host; aplikasi belum mengenkripsi berkas saat tersimpan.

Ledger dan pembayaran bersifat append-only melalui API; tidak ada penghapusan transaksi finansial atau unggah file bebas. Belum ada integrasi pembayaran bank, email, notifikasi push, multi-kelas, atau layanan pemindaian malware. Validasi gambar memeriksa signature dan ukuran, bukan pemindaian malware. Pemilik akses langsung database tetap merupakan operator tepercaya, termasuk terhadap audit.

## Pengujian

```powershell
npm test
npx playwright install chromium
npm run test:e2e
npm audit
```

Pengujian memakai database fiktif terpisah di `test-results/`, tidak mengubah `data/` utama. Port uji adalah 3101 (API) dan 3102 (browser). Kedua port harus kosong. `fflate` dipakai untuk memeriksa isi ZIP/XML ekspor XLSX dalam pengujian.

- 8 kelompok API: sesi/CSRF/Origin/pembatasan login, seluruh peran, bukti privat, absensi dan rollback, kas dan kelebihan pembayaran, jadwal/piket/progres pribadi, validitas PDF/CSV/XLSX, pencabutan sesi setelah ganti sandi.
- 4 skenario browser Chromium: sekretaris menyimpan absensi dan mengunduh laporan; bendahara mengunggah nota dan menerima iuran lalu berganti ke siswa untuk memeriksa privasi; ketua menerbitkan pengumuman/tugas/persetujuan; siswa pada viewport 390 px menandai tugas dan memuat ulang progres.
- Tangkapan layar: `test-results/dashboard-desktop.png` dan `test-results/dashboard-mobile.png`. Trace disimpan saat kegagalan; lihat dengan `npx playwright show-trace <path-trace.zip>`.

Hasil verifikasi implementasi dicatat di [docs/VERIFIKASI.md](docs/VERIFIKASI.md). Tidak ada push ke remote yang dilakukan.
