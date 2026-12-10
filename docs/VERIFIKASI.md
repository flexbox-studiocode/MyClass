# Verifikasi MyClass

Tanggal: 10 Desember 2026 (Asia/Jakarta).

Alur yang diperiksa: pengguna masuk melalui browser, memakai fungsi sesuai peran, server memvalidasi permintaan dan menyimpan data SQLite/bukti privat, kemudian browser menampilkan perubahan yang tetap ada setelah dimuat ulang.

| Batas alur             | Hasil / bukti                                                                                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser → autentikasi  | Login empat peran, logout, token HttpOnly/SameSite=Strict; permintaan tanpa login ditolak 401.                                                                                      |
| Browser → API → SQLite | Absensi dan pembayaran disimpan, ditampilkan ulang; ceklis tugas pribadi bertahan setelah reload.                                                                                   |
| Otorisasi              | Panggilan API lintas modul ditolak 403, termasuk sekretaris mengubah kas, bendahara mengubah absensi, dan siswa menerbitkan pengumuman.                                             |
| Privasi                | Surat medis ditolak untuk bendahara/ketua/siswa; daftar pembayaran untuk peran selain bendahara hanya memuat pemilik sesi; ketua hanya menerima audit tanpa detail sensitif.        |
| Validasi / integritas  | Nominal negatif, pembayaran berlebih, tanggal invalid, jam selesai lebih awal, bukti SVG dan piket hari yang salah ditolak. Kegagalan satu baris absensi membatalkan seluruh batch. |
| Bukti                  | Unggah nota melalui browser, transaksi tercatat dan nota dapat dibuka anggota. Bukti tanpa transaksi belum terbuka ke anggota. Direktori privat tidak dilayani static server.       |
| Ekspor                 | CSV tanpa catatan/surat medis, PDF memiliki header PDF, XLSX berhasil di-unzip dengan workbook dan worksheet XML valid. Unduhan PDF melalui browser diuji.                          |
| UI responsif           | Screenshot desktop 1280 px dan ponsel 390 px diperiksa. Ponsel tidak melampaui lebar viewport; menu dan checklist dapat digunakan.                                                  |
| Dependensi             | Pustaka Excel awal diganti; override minimatch memakai versi perbaikan. Pemeriksaan npm audit akhir: 0 kerentanan.                                                                  |

Perbaikan dari pengujian: sidebar dibuat dapat digulir agar tombol Keluar tetap terjangkau pada viewport pendek. Selector pengujian keterangan transaksi dibuat spesifik karena meta description memiliki nama yang sama.

8 kelompok pengujian API dan 4 skenario E2E lulus. Tidak ada deployment/push. Bukti runtime lokal dan tangkapan layar berada di direktori test-results yang diabaikan Git; perintah reproduksi tersedia di README.

Batas verifikasi: Chromium desktop/mobile, satu instance lokal, database demo; bukan pengujian penetrasi independen, beban besar, browser Safari/Firefox, atau lingkungan production. Backup/restore perlu dioperasikan sesuai petunjuk README pada host tujuan.
