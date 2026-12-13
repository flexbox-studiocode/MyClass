# Impor, ekspor, dan logo MyClass

Pembaruan 13 Desember 2026. Menu **Impor & ekspor** tersedia di bagian Pengelolaan. Tombol pada halaman masing-masing modul membuka jenis data yang sesuai. Logo MyClass tampil pada header HP, sidebar, halaman login, pusat data, dan laporan PDF dari pusat data.

## Mengimpor data

1. Masuk menggunakan akun petugas yang sesuai. Pilih **Impor & ekspor → Impor data**, lalu pilih jenis data.
2. Unduh **template Excel atau CSV**. Ganti baris contoh dengan data sebenarnya, dengan mempertahankan semua nama kolom. Untuk Excel, gunakan sheet pertama dan tempel rumus sebagai nilai.
3. Unggah file, lalu klik **Periksa file**. File CSV menggunakan UTF-8; pemisah koma atau titik koma dan BOM didukung. Setiap file maksimal 2 MB dan 500 baris data.
4. Periksa baris **Siap**, **Dilewati**, dan **Perbaiki**. Jika ada kesalahan, perbaiki file dan periksa lagi. Nomor pada pratinjau menunjukkan urutan baris data setelah header, bukan nomor baris fisik CSV yang berisi baris kosong atau teks multiline.
5. Klik **Simpan ... data baru**. Seluruh batch disimpan dalam satu transaksi. Bila ada kegagalan, tidak ada sebagian data yang tertinggal. Pratinjau berlaku selama 15 menit, terikat pada akun dan sesi yang membuatnya, dan hanya bisa disimpan sekali. Jika data terkait berubah, lakukan pemeriksaan ulang.

Data yang sudah ada tidak ditimpa. Perubahan akun lama menggunakan menu Admin BPH; perubahan absensi lama menggunakan halaman Absensi. Kalender, tugas, dan pengumuman baru yang identik dilewati. Identitas pengeluaran yang sama juga dilewati agar transaksi tidak terulang.

| Jenis data       | Petugas impor      | Isi template                                                     |
| ---------------- | ------------------ | ---------------------------------------------------------------- |
| Anggota kelas    | Admin BPH          | nomor_absen, nama, email, peran, aktif                           |
| Absensi          | Sekretaris         | tanggal, nomor_absen, status, catatan                            |
| Buku kas         | Bendahara          | tanggal, jenis, nominal, keterangan, nota                        |
| Periode iuran    | Bendahara          | periode, iuran                                                   |
| Pembayaran iuran | Bendahara          | tanggal, nomor_absen, periode, nominal                           |
| Jadwal pelajaran | Sekretaris         | hari, jam_mulai, jam_selesai, mata_pelajaran, guru, perlengkapan |
| Jadwal piket     | Sekretaris         | hari, nomor_absen                                                |
| Tugas kelas      | Sekretaris / ketua | judul, mata_pelajaran, tipe, tenggat                             |
| Pengumuman       | Ketua              | judul, isi, disematkan                                           |

**Format nilai:** tanggal `YYYY-MM-DD`; jam `HH:mm`; nominal rupiah integer tanpa `Rp`/pemisah ribuan; hari Senin–Jumat; peran `siswa`, `ketua`, `sekretaris`, `bendahara`; aktif/disematkan `Ya` atau `Tidak`. Nama kolom tetap harus ada meskipun nilai opsionalnya kosong. Panduan beserta contoh setiap kolom juga tersedia langsung di halaman impor.

## Urutan yang disarankan

Impor anggota terlebih dahulu, kemudian periode iuran, lalu pembayaran dan jadwal yang merujuk nomor absen. Akun admin tidak dimasukkan ke daftar anggota melalui impor. Nomor absen dan email anggota harus unik; nomor yang belum ditemukan atau nonaktif ditolak untuk absensi, pembayaran, dan piket.

Sandi awal anggota dibuat acak oleh server. Setelah impor, klik **Unduh akun & sandi awal** sebelum meninggalkan halaman, lalu berikan sandi kepada masing-masing pemilik secara pribadi. Daftar sandi hanya tersedia pada respons impor tersebut, tidak disimpan sebagai teks biasa dan tidak disertakan pada ekspor anggota. Bila terlewat, admin dapat mengatur ulang sandi melalui menu Anggota & peran. Minta anggota mengganti sandi awal melalui Profil saya.

## Kas dan bukti pengeluaran

Untuk pengeluaran, isi kolom **nota** dengan nama gambar, misalnya `nota-spidol.png`, lalu lampirkan gambar tersebut pada formulir impor. Maksimal 20 nota, masing-masing PNG/JPEG valid berukuran 2 MB. Nama lampiran tidak boleh sama. Bendahara juga dapat memakai ID nota privat miliknya yang sudah tersimpan. Pemasukan biasa tidak memerlukan nota.

Nota tersimpan di penyimpanan privat selama pratinjau dan hanya terbuka ke anggota setelah transaksi disimpan. Pemeriksaan berkas memakai ukuran dan signature PNG/JPEG, bukan pemindaian malware. Lampiran pratinjau yang ditinggalkan tetap privat dan mengikuti pengelolaan penyimpanan/retensi operator.

Pembayaran siswa otomatis membuat pemasukan di buku kas. Pemasukan dengan keterangan khusus `Iuran kelas • ...` dilewati pada impor buku kas dan harus dipindahkan melalui **Pembayaran iuran**, supaya tidak menjadi pemasukan kedua. Total pembayaran yang diimpor dihitung bersama pembayaran lama; kelebihan tagihan ditolak sebelum ada data yang disimpan.

## Mengekspor data

Pilih **Ekspor data → jenis data → Excel / CSV / PDF**. Absensi, kas, pembayaran, dan tugas dapat dibatasi dengan rentang tanggal; kosongkan untuk semua data. Ekspor maksimal 5000 baris; pilih rentang yang lebih kecil jika melebihi batas.

- Anggota dan emailnya hanya dapat diekspor admin; sandi tidak ikut.
- Sekretaris dapat mengekspor seluruh absensi. Pengguna anggota lain hanya menerima absensi sendiri. Catatan serta surat kesehatan tidak ikut ekspor.
- Bendahara dapat mengekspor seluruh pembayaran. Anggota lain hanya menerima pembayarannya sendiri; admin tidak menerima daftar tunggakan siswa.
- Buku kas dan nota yang sudah terhubung tetap transparan. Ekspor buku kas tidak memuat identitas pembayar.
- Jadwal, piket, tugas, dan pengumuman dapat diekspor oleh seluruh pengguna.
- CSV/Excel berisi data tabel lengkap. PDF memuat logo, identitas kelas, header tabel berulang, dan nomor halaman; setiap teks sel yang panjang diringkas sampai 400 karakter. Lampiran kesehatan, status penyelesaian tugas pribadi, ceklis harian, sesi, serta audit tidak termasuk pemindahan tabel ini. Cadangan lengkap tetap memakai seluruh DATA_DIR sesuai README.

CSV menggunakan perlindungan terhadap formula pada sel yang berawalan karakter khusus. Excel tidak menerima rumus, makro, tautan eksternal, DTD/entitas XML, arsip dengan lebih dari 200 entri, atau isi di atas 20 MB setelah dibuka.

## Mengunduh logo

Masuk sebagai admin → **Admin BPH → Identitas kelas**. Tersedia **Unduh ikon SVG** dan **Unduh logo lengkap**. File original ada di `public/logo.svg` dan `public/logo-wordmark.svg`. Header HP memiliki tombol logo yang mengembalikan pengguna ke beranda.
