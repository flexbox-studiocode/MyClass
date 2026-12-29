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
| admin@myclass.demo      | Admin BPH   |
| sekretaris@myclass.demo | Sekretaris  |
| bendahara@myclass.demo  | Bendahara   |
| ketua@myclass.demo      | Ketua kelas |
| siswa@myclass.demo      | Siswa       |

Terdapat 12 anggota kelas fiktif dan satu akun admin BPH terpisah. Lima akun di atas mewakili seluruh peran. Tombol pengisian akun demo hanya muncul ketika database memiliki penanda demo.

## Admin BPH dan desain baru

Pembaruan 12 Desember 2026: beranda dengan ilustrasi original, identitas MyClass yang konsisten, navigasi berkelompok, judul fitur yang langsung, serta akses cepat sesuai peran. Tampilan anggota pada ponsel menjadi kartu agar tombol Edit dan Atur sandi mudah dijangkau. Tanggal absensi/piket yang dipilih tetap tersimpan selama tab browser dibuka.

Akun **Admin BPH khusus** mengelola menu **Admin BPH**:

1. **Anggota & peran** — tambah akun, cari anggota, filter peran, edit nama/email/nomor/peran, nonaktifkan/aktifkan akun, dan atur ulang sandi.
2. **Identitas kelas** — nama kelas, nama sekolah, tahun ajaran, foto profil, dan foto sampul yang tersimpan untuk seluruh anggota.
3. **Riwayat aktivitas** — 200 aktivitas terbaru dengan istilah Indonesia, tanpa detail surat kesehatan atau sandi.

Admin tidak masuk daftar absensi/iuran/piket. Sekretaris, bendahara, dan ketua tetap menjadi anggota kelas dengan tugas masing-masing. Admin tidak dapat menonaktifkan atau mengganti perannya sendiri, dan minimal satu admin harus tetap aktif. Perubahan peran/email/status serta reset sandi mencabut sesi pengguna terkait; akun nonaktif tidak bisa login. Riwayat anggota tetap tersimpan, bukan dihapus.

Jika memperbarui database demo versi lama, jalankan **npm run seed:admin** sekali. Perintah ini menambahkan akun admin demo tanpa menghapus data atau mengatur ulang sandi akun yang sudah ada. Database lama dimigrasikan otomatis, dengan snapshot SQLite di **DATA_DIR/before-admin-<waktu>.sqlite** sebelum perubahan tabel pengguna.

## Fitur dan akses

### Absensi dan uang kas yang nyaman di HP

- **Absensi:** kartu siswa dengan tombol Hadir/Sakit/Izin/Alpa minimal 44 px, pencarian nama/nomor absen, filter status, dan ringkasan yang diperbarui saat diisi. Tombol simpan tetap terjangkau saat menggulir; perubahan yang belum disimpan diberi tanda. Mengganti tanggal saat ada perubahan memerlukan pilihan lanjut/batal. Filter tidak membuang catatan atau file yang dipilih. Rekap bulanan bisa dibuka/tutup; anggota hanya melihat riwayatnya sendiri.
- **Uang kas:** saldo dan arus dana dalam kartu yang konsisten dengan dashboard. Gunakan pintasan Buku kas/Iuran/Patungan untuk berpindah bagian. Cari keterangan transaksi dan filter pemasukan/pengeluaran; pada HP transaksi menjadi kartu dengan nominal dan tautan nota. Total nominal pada hasil pencarian adalah jumlah nominal transaksi yang tampil, bukan saldo.
- **Iuran:** bendahara mencari siswa dan menyaring status lunas/belum lunas. Tombol Catat bayar pada kartu siswa mengisi nama, periode terpilih, serta sisa nominal; pembayaran sebagian tetap didukung. Form menampilkan sisa tagihan dan menonaktifkan simpan jika periode sudah lunas. Siswa hanya menerima dan melihat iurannya sendiri, sedangkan admin BPH tetap hanya memantau kas bersama.
- **Patungan:** masukkan nominal rupiah dan jumlah peserta bilangan bulat. Perhitungan dibulatkan ke atas dan hanya simulasi, tanpa membuat transaksi.

### Dashboard dan login untuk HP

Dashboard menampilkan ringkasan kehadiran, saldo kas, jumlah tugas pribadi yang belum selesai, dan anggota kelas. Kartu ringkasan yang memiliki panah dapat diketuk untuk membuka fitur terkait. Akses cepat mengikuti peran; pada HP disusun menjadi tiga tombol ringkas. Progres tugas tetap pribadi, dan tautan pengumuman membuka isi lengkapnya.

Pilih **Hari ini / Besok** pada agenda dashboard untuk menyiapkan perlengkapan. Tombol **Jadwal** membuka hari yang sedang dipilih. Akhir pekan menampilkan keterangan istirahat; tautan jadwal tetap membuka hari sekolah.

Halaman login memiliki kolom 16 px, tombol masuk dengan status proses, **Lihat/Tutup** kata sandi, peringatan Caps Lock, serta bantuan akun dari admin BPH. Pilihan demo hanya mengisi akun; pengguna tetap menekan Masuk sendiri. Tampilan diuji pada lebar 320, 390, 768, dan 1440 px.

### Ruang kerja yang lebih praktis

- **Tugas kelas:** ringkasan progres pribadi, pencarian judul/mata pelajaran, filter status (belum selesai, lewat tenggat, hari ini, selesai) dan filter pelajaran. Penanda tenggat relatif membantu melihat prioritas. Pengingat beranda membuka daftar tugas yang perlu diperhatikan.
- **Jadwal pelajaran:** tampilan harian atau satu minggu, dilengkapi jam, guru, dan perlengkapan. Sekretaris dapat mengedit langsung; jam berurutan dan bentrokan jadwal diperiksa saat edit.
- **Pengumuman:** pencarian isi/judul, filter pengumuman disematkan, edit langsung, serta tombol sematkan/lepas sematan bagi ketua.
- **Pencarian cepat:** klik tombol pencarian di header atau tekan **Ctrl+K / Cmd+K**, lalu cari menu, tugas, pelajaran, atau pengumuman. Gunakan panah dan Enter untuk membuka hasil. Pada HP tombol tampil sebagai ikon pencarian. Pencarian hanya mencakup isi kelas bersama.
- Mengedit tugas mempertahankan ceklis pribadi seluruh anggota. Versi data diperiksa server agar suntingan pengurus tidak menimpa perubahan yang lebih baru. Jika muncul pesan konflik, muat ulang halaman lalu periksa data terbaru sebelum mengedit kembali. Perubahan masuk riwayat aktivitas.

### Foto profil dan sampul kelas

Pembaruan 15 Desember 2026: beranda kini menampilkan sampul, avatar, nama kelas, sekolah, dan tahun ajaran dalam satu kartu identitas. Avatar kelas juga tampil pada navigasi. Identitas aplikasi tetap memakai logo MyClass.

Untuk menambahkan foto: masuk sebagai **Admin BPH → Identitas kelas → Foto & tampilan → Unggah foto**, pilih gambar, periksa pratinjau potongan tengahnya, lalu tekan **Unggah foto** pada dialog. Tombol **Ubah tampilan kelas** di beranda juga membuka pengaturan ini. Foto dapat diganti atau dihapus; jika belum ada foto, aplikasi memakai inisial dan sampul bawaan.

- Format **JPG, PNG, atau WebP** tanpa animasi; ukuran maksimal **5 MB**, minimal **64 × 64 piksel**, dan maksimal **24 megapiksel**.
- Server mendekode gambar, menyesuaikan orientasi, memotong bagian tengah, dan menyimpan WebP tanpa metadata EXIF/ICC. Foto profil menjadi **512 × 512**, sampul **1600 × 600**. Pratinjau menampilkan rasio potongan yang sesuai; belum tersedia penggeseran titik potong secara manual.
- Foto hanya dapat diubah admin, dan hanya dapat dibuka pengguna yang sudah login. Berkas disimpan di **DATA_DIR/class-media**, di luar direktori public. Endpoint tidak menyimpan cache foto di browser. Foto yang diganti/dihapus dibersihkan; perubahan dicatat pada audit. Cadangan seluruh DATA_DIR mencakup foto kelas.
- Pengujian membuktikan foto tetap tersedia sesudah server dimulai ulang, metadata gambar dibuang, dan request tamu maupun mutasi dari peran lain ditolak. Screenshot memakai gambar fiktif sebagai fixture pengujian; aplikasi utama tidak otomatis memasang foto contoh.

### Impor dan ekspor semua modul

Menu **Impor & ekspor** menyediakan template, unggah CSV/Excel, pemeriksaan per baris, dan konfirmasi sebelum penyimpanan untuk anggota, absensi, buku kas, periode/pembayaran iuran, jadwal pelajaran, piket, tugas, dan pengumuman. Jenis data dan tindakan yang terlihat mengikuti peran. Ekspor Excel/CSV/PDF tersedia sesuai akses, dengan logo dan nomor halaman pada PDF.

Petunjuk format file, urutan impor, nota wajib, dan perlindungan data ada di [panduan impor-ekspor](docs/IMPOR_EKSPOR.md). Logo juga dapat diunduh melalui **Admin BPH → Identitas kelas** dan selalu terlihat pada header HP.

| Modul        | Perilaku                                                                                                                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ringkasan    | Jumlah anggota, ringkasan kehadiran hari ini, saldo, pelajaran, tugas, piket, pengumuman                                                                                                                                                           |
| Absensi      | Sekretaris mengisi/mengedit per tanggal; semua mulai Hadir. Sakit/Izin memiliki catatan dan surat opsional. Rekap bulanan, persentase, peringatan mulai 3 Sakit/Alpa. Peran lain hanya melihat catatan kehadirannya sendiri.                       |
| Kas          | Bendahara mencatat pemasukan, pengeluaran dengan nota wajib, periode iuran dan pembayaran parsial. Pembayaran otomatis masuk buku kas; kelebihan pembayaran ditolak secara atomik. Kalkulator patungan tersedia untuk semua.                       |
| Transparansi | Semua anggota melihat saldo, arus kas dan nota pengeluaran. Daftar pembayaran dan total sisa iuran siswa lain hanya tersedia untuk bendahara; peran lain menerima pembayaran miliknya sendiri. Keterangan iuran publik tidak berisi nama pembayar. |
| Pelajaran    | Sekretaris menambah, mengedit, dan menghapus jadwal per hari, jam, guru, dan perlengkapan; tampilan harian/mingguan.                                                                                                                               |
| Piket        | Sekretaris membagi petugas mingguan; ceklis harian dapat diubah sekretaris atau petugas yang bersangkutan. Tanggal harus sesuai hari tugas.                                                                                                        |
| Tugas        | Ketua/sekretaris membuat, mengedit, dan menghapus tugas individu/kelompok beserta tenggat. Pencarian dan filter prioritas tersedia; progres tetap pribadi.                                                                                         |
| Pengumuman   | Ketua menerbitkan, mengedit, menyematkan/lepas sematan, dan menghapus pengumuman. Semua anggota dapat mencari dan membacanya.                                                                                                                      |
| Laporan      | Sekretaris mengekspor rekap absensi, bendahara mengekspor arus kas ke PDF, CSV, atau XLSX; rentang bebas dengan pintasan minggu/bulan/semester. Surat dan catatan kesehatan tidak ikut ekspor.                                                     |
| Persetujuan  | Ketua mencatat peninjauan rentang laporan. Ini merupakan catatan persetujuan, bukan pembekuan data; perubahan berikutnya tetap masuk audit.                                                                                                        |
| Audit        | Login, unggah/akses bukti, perubahan data, persetujuan, dan ekspor tercatat. Ketua dan admin BPH melihat 200 aktivitas terbaru tanpa detail sensitif. Trigger database menolak UPDATE/DELETE pada audit.                                           |
| Profil       | Informasi peran dan penggantian sandi. Mengganti sandi mencabut semua sesi pengguna.                                                                                                                                                               |

## Arsitektur dan perlindungan data

- **Express 5**, JavaScript browser tanpa proses build, dan **SQLite** persisten di `data/myclass.sqlite`. Foreign key, WAL, query berparameter, serta transaksi untuk perubahan terkait dipakai di server.
- Validasi Zod pada setiap mutasi: enum peran/status, tanggal, waktu, nominal integer positif, panjang teks, dan hubungan data. Pembatasan peran berlaku di API, bukan hanya visibilitas tombol.
- Kata sandi di-hash dengan `scrypt` dan salt acak. Token sesi acak 256-bit hanya berada dalam cookie HttpOnly/SameSite=Strict; hash token tersimpan di database. Sesi kedaluwarsa setelah 8 jam. Percobaan login gagal dibatasi 8 kali per kombinasi alamat klien/email selama 15 menit.
- Mutasi memerlukan Origin yang cocok serta token CSRF sesi (kecuali login, yang tetap memerlukan Origin). Helmet mengatur header keamanan dan CSP. Teks pengguna di-escape saat dirender; ekspor CSV melindungi sel berawalan formula.
- Bukti hanya PNG/JPEG, maksimal 5 MB, diperiksa signature isinya. Nama asli tidak disimpan. Berkas berada di `data/private` dengan ID acak, **di luar public** dan hanya dikirim melalui endpoint terautentikasi. Surat medis hanya untuk sekretaris, termasuk jika URL diketahui; nota belum tertaut transaksi tidak terbuka ke anggota lain.
- Ketua, sekretaris, dan bendahara diperlakukan sebagai anggota kelas; akun admin BPH khusus berada di luar daftar absensi/iuran. Tidak ada pendaftaran publik. Hanya admin BPH yang dapat menetapkan peran akun melalui panel admin.
- UI memakai palet #2563EB, #F8FAFC, #0F172A, #F59E0B, #10B981, #EF4444, #DBEAFE, #E2E8F0. Logo tersedia di `public/logo.svg` dan `public/logo-wordmark.svg`; ilustrasi vektor beranda ada di `public/classroom.svg`; tidak memerlukan font, gambar, atau CDN eksternal.

### Database nyata tanpa demo

Pilih `DATA_DIR` baru di `.env`, lalu buat admin pertama melalui CLI. Setelah itu masuk sebagai admin untuk membuat anggota melalui panel Admin BPH. Jangan jalankan seed untuk data nyata. Siswa memerlukan akun sendiri untuk memiliki absensi/iuran/progres pribadi.

```powershell
$env:NEW_USER_PASSWORD = 'GantiDenganSandiUnikYangPanjang'
npm run user -- "Admin BPH" admin@sekolah.id admin
Remove-Item Env:NEW_USER_PASSWORD
```

Peran yang diterima: `admin`, `sekretaris`, `bendahara`, `ketua`, `siswa`. Admin tidak diberi nomor absen; anggota lain memerlukan nomor absen unik. Email harus unik untuk semua akun. Admin dapat mengatur ulang sandi anggota melalui panel tanpa mengetahui sandi lamanya. Pemulihan akun admin terakhir memerlukan operator tepercaya; reset melalui email belum disediakan.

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

Pengujian memakai database fiktif terpisah di `test-results/`, tidak mengubah `data/` utama. Port uji adalah 3101 (API), 3102 (browser), dan 3103 (impor-ekspor). Ketiganya harus kosong. `fflate` memeriksa batas isi arsip Excel, dan `read-excel-file` membaca file XLSX. Contoh PDF untuk pemeriksaan visual ditulis ke `tmp/pdfs/` yang diabaikan Git.

- 9 kelompok API: sesi/CSRF/Origin/pembatasan login, seluruh peran, bukti privat, absensi dan rollback, kas dan kelebihan pembayaran, jadwal/piket/progres pribadi, validitas PDF/CSV/XLSX, pencabutan sesi setelah ganti sandi, serta pengelolaan admin BPH dan pencabutan sesi saat peran/status berubah.
- 1 pengujian migrasi database versi lama: ID dan catatan tetap utuh, relasi foreign key valid, serta snapshot backup dan migrasi idempoten.
- 10 kelompok impor-ekspor: seluruh modul, CSV BOM/titik koma, template Excel, sandi acak, pratinjau terikat sesi, replay, kegagalan atomik, pembayaran berlebih, nota, konflik data, masa berlaku, batas berkas/rumus/ZIP, perlindungan iuran ganda, serta ekspor 27 kombinasi modul/format dan privasinya.
- 1 kelompok API foto kelas: unggah/ganti/hapus, RBAC, CSRF/Origin, dekode gambar rusak/SVG/terlalu kecil/terlalu besar, stripping metadata, dimensi keluaran, pembersihan file, dan persistensi sesudah restart. Ditambah 3 kelompok edit/revisi/pencarian: total server **24 pengujian**.
- 5 skenario browser Chromium: admin BPH membuat/mengubah/menonaktifkan akun, mengatur ulang sandi, memperbarui identitas kelas, dan memakai kartu anggota di ponsel; sekretaris menyimpan absensi dan mengunduh laporan; bendahara mengunggah nota dan menerima iuran lalu berganti ke siswa untuk memeriksa privasi; ketua menerbitkan pengumuman/tugas/persetujuan; siswa pada viewport 390 px menandai tugas dan memuat ulang progres.
- 4 skenario browser impor-ekspor: admin mengimpor anggota dan mengunduh sandi sekali, sekretaris memperbaiki file lalu mengimpor tugas Excel, bendahara mengimpor pengeluaran dengan nota, dan siswa mengekspor data sendiri di HP sambil melihat logo.
- 2 skenario browser profil kelas: unggah foto profil/sampul dengan pratinjau, tampil untuk anggota setelah reload, penolakan akses tamu, membatalkan pilihan, mengganti foto, dan menghapusnya dari HP. Dengan skenario ruang kerja, dashboard/login, dan absensi/kas, total E2E **22 skenario**. Screenshot: `test-results/class-profile-desktop.png`, `class-profile-mobile.png`, dan `class-profile-settings.png`.
- 4 skenario ruang kerja menguji edit tugas dengan progres setelah reload, filter prioritas, edit jadwal dan validasi jam, tampilan mingguan, edit/sematkan pengumuman, pencarian keyboard/HP, serta batas akses siswa. Screenshot: `test-results/workspace-tasks-desktop.png`, `workspace-tasks-mobile.png`, `workspace-lessons-mobile.png`, `workspace-announcements.png`, dan `workspace-search-mobile.png`.
- 3 skenario dashboard/login menguji kesalahan masuk dan percobaan ulang, bantuan akun, tampilan sandi, agenda besok, tautan jadwal/pengumuman, dan tata letak pada 4 lebar layar. Screenshot: `test-results/login-home-desktop.png`, `login-home-mobile.png`, `dashboard-home-1440.png`, dan `dashboard-home-390.png`.
- 4 skenario absensi/kas menguji catatan dan surat yang tetap dipilih saat filter/status berubah, konfirmasi ganti tanggal, simpan/reload, pembayaran sebagian melalui kartu siswa, pencarian kas dan nota, privasi, serta lebar 320/390/768/1440 px. Screenshot: `test-results/attendance-operations-mobile.png`, `attendance-personal-mobile.png`, `cash-operations-mobile.png`, `attendance-operations-desktop.png`, dan `finance-operations-desktop.png`.
- Tangkapan layar: `test-results/dashboard-desktop.png`, `test-results/dashboard-mobile.png`, `test-results/login-redesign.png`, `test-results/dashboard-admin.png`, `test-results/admin-members-desktop.png`, dan `test-results/admin-members-mobile.png`. Trace disimpan saat kegagalan; lihat dengan `npx playwright show-trace <path-trace.zip>`.

Hasil verifikasi implementasi dicatat di [docs/VERIFIKASI.md](docs/VERIFIKASI.md).
