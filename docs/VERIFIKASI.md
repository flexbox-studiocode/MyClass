# Verifikasi MyClass

Tanggal: 30 Desember 2026 (Asia/Jakarta).

Alur yang diperiksa: pengguna masuk melalui browser, memakai fungsi sesuai peran, server memvalidasi permintaan dan menyimpan data SQLite/bukti privat, kemudian browser menampilkan perubahan yang tetap ada setelah dimuat ulang.

| Batas alur             | Hasil / bukti                                                                                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser → autentikasi  | Login lima peran, logout, token HttpOnly/SameSite=Strict; permintaan tanpa login ditolak 401.                                                                                       |
| Browser → API → SQLite | Absensi dan pembayaran disimpan, ditampilkan ulang; ceklis tugas pribadi bertahan setelah reload.                                                                                   |
| Otorisasi              | Panggilan API lintas modul ditolak 403, termasuk sekretaris mengubah kas, bendahara mengubah absensi, dan siswa menerbitkan pengumuman.                                             |
| Privasi                | Surat medis ditolak untuk bendahara/ketua/siswa; daftar pembayaran untuk peran selain bendahara hanya memuat pemilik sesi; ketua hanya menerima audit tanpa detail sensitif.        |
| Validasi / integritas  | Nominal negatif, pembayaran berlebih, tanggal invalid, jam selesai lebih awal, bukti SVG dan piket hari yang salah ditolak. Kegagalan satu baris absensi membatalkan seluruh batch. |
| Bukti                  | Unggah nota melalui browser, transaksi tercatat dan nota dapat dibuka anggota. Bukti tanpa transaksi belum terbuka ke anggota. Direktori privat tidak dilayani static server.       |
| Ekspor                 | CSV tanpa catatan/surat medis, PDF memiliki header PDF, XLSX berhasil di-unzip dengan workbook dan worksheet XML valid. Unduhan PDF melalui browser diuji.                          |
| UI responsif           | Screenshot desktop 1280 px dan ponsel 390 px diperiksa. Ponsel tidak melampaui lebar viewport; menu dan checklist dapat digunakan.                                                  |
| Dependensi             | Pustaka Excel awal diganti; override minimatch memakai versi perbaikan. Pemeriksaan npm audit akhir: 0 kerentanan.                                                                  |

Perbaikan dari pengujian: sidebar dibuat dapat digulir agar tombol Keluar tetap terjangkau pada viewport pendek. Selector pengujian keterangan transaksi dibuat spesifik karena meta description memiliki nama yang sama.

24 pengujian server (13 kelompok API termasuk foto kelas dan ruang kerja, 1 migrasi, 10 kelompok impor-ekspor) serta 22 skenario E2E lulus. Bukti runtime lokal dan tangkapan layar berada di direktori test-results yang diabaikan Git; perintah reproduksi tersedia di README.

Pembaruan absensi dan uang kas untuk HP:

- Kartu absensi menggantikan tabel input lebar. Tombol status minimal 44 px, pencarian nama/nomor dan filter status hanya menyembunyikan kartu; catatan serta lampiran yang dipilih dipertahankan dalam memori halaman. Mengubah status Sakit ke Izin tidak membuang file. Lampiran tidak disimpan pada localStorage/sessionStorage.
- Ringkasan Hadir/Sakit/Izin/Alpa mengikuti isian hari terpilih untuk sekretaris dan rekap periode untuk anggota. Savebar menandai perubahan belum tersimpan, menangani error, dan menyimpan seluruh daftar tanpa tergantung filter. Konfirmasi ganti tanggal diuji untuk batal dan lanjut. Rekap bulanan dapat dibuka/tutup, sedangkan riwayat pribadi tidak memuat siswa lain atau catatan medis.
- Buku kas memakai kartu transaksi pada HP dengan pencarian keterangan, filter jenis, nominal, serta nota. Saldo dan ringkasan arus dana tetap menghitung seluruh transaksi; total nominal hasil filter diberi label tersendiri. Pintasan Buku kas/Iuran/Patungan memindahkan fokus dan posisi gulir ke bagian terkait.
- Bendahara dapat mencari/filter pembayaran dan membuka form dari kartu siswa. Form mengisi siswa, periode, serta nominal sisa; pembayaran sebagian 5.000 dari tagihan 25.000 diuji melalui browser dan tetap tercatat sesudah reload. Periode lunas tidak dapat disubmit dari form ini. Endpoint server tetap memvalidasi hak akses dan nominal.
- Siswa hanya melihat kartu pembayaran miliknya. Pencarian siswa, tombol pencatatan, surat, dan catatan medis tidak dirender pada akun siswa. Admin BPH tetap menerima tampilan pengelolaan iuran tanpa daftar tunggakan anggota.
- Empat skenario tambahan menguji alur di atas, kalkulator pembulatan/bilangan bulat, serta tampilan 320/390/768/1440 px tanpa overflow. Screenshot desktop dan HP diperiksa setelah halaman selesai dirender. Surat dan transaksi tambahan dibuat pada database uji terisolasi.

Pembaruan dashboard dan login untuk HP:

- Ringkasan dashboard menjadi kartu yang dapat membuka fitur, dengan jumlah tugas pribadi yang belum selesai untuk anggota dan jumlah tugas terdaftar untuk admin. Akses cepat mengikuti peran; HP menampilkan tiga pintasan ringkas. Kartu identitas mempertahankan profil/sampul kelas yang sudah tersimpan.
- Agenda dapat beralih antara hari ini dan besok. Tanggal memakai zona Asia/Jakarta, daftar pelajaran mengikuti hari terpilih, dan tombol Jadwal membuka hari yang sama. Akhir pekan memiliki tampilan kosong yang jelas. Tautan pengumuman membuka dan menyorot entri lengkap.
- Login menampilkan/samarkan sandi tanpa mengubah isinya, memberi petunjuk Caps Lock dan bantuan admin BPH, menunjukkan proses masuk, memfokuskan pesan error, serta mengaktifkan ulang tombol untuk percobaan berikutnya. Kata sandi tidak disimpan pada localStorage. Kredensial demo tetap memerlukan penekanan tombol Masuk.
- Tiga skenario browser tambahan menguji kegagalan login dan percobaan ulang, bantuan akun, toggle sandi, perpindahan agenda besok menuju jadwal, pembukaan pengumuman, kartu saldo, serta lebar 320/390/768/1440 px tanpa overflow. Pada HP input login 16 px dan tombol utama minimal 44 px. Screenshot login serta dashboard desktop/HP diperiksa secara visual.

Pembaruan ruang kerja tugas, jadwal, pengumuman, dan pencarian:

- Pengurus dapat mengedit tugas tanpa menghapus progres anggota. API menguji validasi, 403 untuk peran yang tidak berwenang, 404 data hilang, 409 revisi lama, dan dua suntingan bersamaan yang hanya mengizinkan satu penyimpanan. Revisi tidak bergantung pada ceklis pribadi pengguna. Edit dicatat di audit.
- Edit jadwal menolak jam selesai sebelum mulai dan bentrokan dengan pelajaran lain pada hari yang sama. Edit pengumuman mempertahankan penulis awal; ketua dapat mengatur sematan langsung.
- Pencarian hanya mengembalikan tugas/pelajaran/pengumuman bersama. Login wajib, kata kunci 2–80 karakter, parameter SQL terikat, serta karakter wildcard/injeksi diperlakukan sebagai teks. Identitas akun, catatan kesehatan, pembayaran pribadi, dan audit tidak dicari.
- Browser menguji filter tugas dan progres setelah reload, edit tugas dan jadwal, validasi jam, tampilan jadwal mingguan, pencarian pengumuman serta sematan, dan Ctrl+K/keyboard/HP untuk membuka hasil. Siswa tidak memperoleh tombol edit atau menu Admin BPH. Formulir tetap terbuka sampai halaman selesai diperbarui setelah simpan, sehingga masukan filter tidak hilang saat jeda jaringan.
- Screenshot ruang kerja desktop 1440 px dan HP 390 px tersedia di test-results. Pengujian memastikan halaman tidak melewati lebar viewport.

Pembaruan profil dan sampul kelas:

- Kartu identitas baru di beranda memuat sampul, avatar, sekolah, nama kelas, dan tahun ajaran. Avatar juga muncul pada sidebar. Tanpa unggahan, aplikasi memakai inisial dan desain sampul bawaan. Pengaturan identitas memiliki pratinjau kelas, informasi kelas, dan kartu unggah terpisah untuk profil/sampul.
- Foto hanya dapat diubah admin BPH; pengguna lain hanya dapat membukanya setelah login. Endpoint tamu ditolak 401, mutasi dari peran lain 403, dan mutasi tanpa token CSRF/Origin yang benar ditolak.
- Server memakai sharp untuk benar-benar mendekode dan menulis ulang gambar WebP tanpa metadata. Gambar palsu/rusak, SVG, input terlalu kecil, di atas 5 MB, atau di atas 24 megapiksel ditolak. Output avatar 512 × 512 dan sampul 1600 × 600. Berkas tersimpan di DATA_DIR/class-media dengan nama acak di luar public.
- Penggantian menghapus file lama; penghapusan mengembalikan tampilan bawaan dan tercatat dalam audit. Session dan peran admin diperiksa ulang setelah proses gambar, sebelum penyimpanan. Foto serta sesi tetap bekerja setelah server uji dimulai ulang.
- Dua skenario browser tambahan menguji pratinjau sebelum unggah, pembatalan, upload kedua jenis foto, penggantian, penghapusan lewat HP, tampilan anggota setelah reload, serta penolakan tamu. Kebijakan CSP membolehkan blob hanya untuk pratinjau gambar lokal; aturan lain tetap memakai default Helmet.
- Screenshot desktop 1440 px, HP 390 px, serta pengaturan foto diperiksa secara visual. Gambar sekolah dan avatar pada screenshot adalah fixture fiktif untuk pengujian, bukan foto kelas yang dipasang di aplikasi utama.

Pembaruan pusat data dan logo:

- Sembilan jenis data memiliki template CSV/Excel, pratinjau, pemeriksaan kolom serta referensi, status per baris, dan transaksi impor atomik. Data duplikat tidak ditimpa. Diuji bahwa kegagalan baris kedua membatalkan baris pertama dan bahwa penyimpanan kedua pada pratinjau yang sama ditolak.
- Pratinjau diikat ke akun/sesi, berlaku 15 menit, dan memvalidasi ulang data saat simpan. Sandi baru dibangkitkan acak dan hanya dikirim sekali pada respons impor; ekspor tidak memuat sandi atau catatan kesehatan. Ekspor siswa hanya berisi absensi/pembayaran pribadinya.
- File teks salah format, lebih dari 500 baris, berkas di atas 2 MB, rumus Excel, dan ZIP dengan isi lebih dari 20 MB ditolak. Nominal negatif, referensi nomor absen yang tidak ada, dan total pembayaran yang melebihi sisa tagihan juga ditolak.
- Pengeluaran memerlukan PNG/JPEG yang valid; nota ditolak untuk siswa selama pratinjau dan dapat diakses setelah transaksi disimpan. Pemasukan iuran dengan awalan khusus tidak dapat diimpor ulang sebagai transaksi kas kedua.
- Sebanyak 27 kombinasi ekspor (9 modul × CSV/Excel/PDF) diperiksa. Workbook Excel dibuka ulang; PDF diperiksa headernya dan contoh jadwal dua halaman dirender dengan Poppler lalu dilihat untuk memastikan logo, kolom, header berulang, dan nomor halaman terbaca.
- Browser menguji impor anggota, unduhan kredensial, impor tugas Excel, perbaikan file, nota, serta unduhan pribadi dan PDF di HP. Screenshot baru: `import-preview-desktop.png` dan `export-mobile.png`. Logo pada header HP terbukti terlihat dan tombolnya membuka beranda; logo SVG juga dapat diunduh dari pengaturan admin.

Pembaruan desain dan admin BPH:

- Beranda, halaman login, kartu ringkasan, ilustrasi vektor, dan navigasi diperbarui. Nama fitur dibuat langsung (Absensi, Uang kas, Jadwal, Tugas), dan akses cepat mengikuti peran. Logo tetap konsisten di login, sidebar, favicon, dan footer; versi wordmark juga disediakan.
- Lima peran diuji. Admin BPH dapat membuat akun, mengubah peran, mengatur ulang sandi, menonaktifkan akun, dan mengubah identitas kelas melalui browser. Siswa tidak melihat menu admin dan permintaan API admin dari peran lain ditolak 403.
- Sesi pengguna dicabut saat peran/status/email berubah atau sandi diatur ulang. Akun nonaktif ditolak login; admin tidak dapat mengganti peran atau menonaktifkan dirinya sendiri. Sandinya tidak dikembalikan oleh endpoint daftar akun dan tidak dicatat dalam audit.
- Admin tidak masuk daftar siswa untuk absensi/iuran. Surat kesehatan tetap ditolak untuk admin dan hanya tersedia bagi sekretaris. Hak mutasi kas tidak diberikan kepada admin.
- Migrasi database versi awal diuji pada database terpisah: nomor ID dan catatan absensi tetap utuh, foreign key tetap mengarah ke users, integrity_check menghasilkan ok, backup dibuat, dan menjalankan migrasi lagi tidak menggandakan data/backup.
- Pada viewport 390 px, daftar anggota menjadi kartu dengan peran, status, Edit, dan Atur sandi yang langsung terlihat. Tombol Edit diuji pada layar ini; halaman tidak melampaui lebar viewport.
- Pengujian absensi memilih tanggal selain hari ini dan memuat ulang halaman. Pilihan tanggal disimpan dalam sessionStorage agar filter tetap konsisten tanpa menyimpan catatan pribadi di browser.

Batas verifikasi: Chromium desktop/mobile, satu instance lokal, database demo; bukan pengujian penetrasi independen, beban besar, browser Safari/Firefox, atau lingkungan production. Backup/restore perlu dioperasikan sesuai petunjuk README pada host tujuan.
