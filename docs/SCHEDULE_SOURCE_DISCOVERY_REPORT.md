# SILABSMI — Schedule Source Discovery

**Tanggal:** 3 Desember 2026 WIB
**Branch:** `fix/production-migration-reconciliation`
**Hasil:** Sumber jadwal ditemukan dan dipreview dengan parser aplikasi. File asli tidak dipindahkan atau diubah; tidak ada data yang disimpan ke Supabase.

## Sumber resmi yang ditemukan

| Nama dan lokasi | Format / ukuran | Bukti identitas |
|---|---|---|
| `%USERPROFILE%\OneDrive\Downloads\jadwal.html` (lokal; tidak masuk repository) | HTML, 62.306 byte (62.300 karakter setelah dibaca sebagai teks) | SHA-256 `D26FC06EE03EB8FCE9468FB3D9FAF3B4B925B44EF54DCB209B008513FFC969B1`; waktu modifikasi lokal 2 Desember 2026 18:58:39 WIB |

File memuat panel sumber `p1`, `p3`, `p5`, label tahun akademik `2026/2027`, dan periode `Ganjil`. Parser memetakan panel tersebut ke semester angka 1, 3, dan 5; tahun angkatan untuk masing-masing panel ditentukan oleh mapping parser yang sudah ada. File tidak diedit, dipindahkan, atau disalin ke repository.

## Dry-run parser

File dipilih melalui preview impor lokal pada halaman jadwal SW1 dan SW2. Handler aplikasi membaca `file.text()` lalu menjalankan `parseJadwalHtml`; tombol **Simpan Draf** tidak ditekan.

| Hasil parser | Jumlah |
|---|---:|
| Diterima untuk SW1 | 13 |
| Diterima untuk SW2 | 15 |
| Total diterima SW1 + SW2 | **28** |
| Dikecualikan karena lokasi di luar SW1/SW2 | 114 |
| Deduplikasi gabungan | 0 |
| Exception pembacaan/parser yang tampil | 0 |

Preview membagi hasil accepted secara room-specific dan memperlihatkan 114 lokasi eksternal dikecualikan. Tidak ada sesi dari lokasi lain yang masuk ke hitungan SW1/SW2. Baris yang malformed tetapi diam-diam dilewati tidak memiliki counter tersendiri pada tipe ringkasan parser, sehingga jumlah tersebut tidak dapat dilaporkan sebagai nol secara terpisah. Preview UI juga tidak menampilkan `crossCheckDiffs`; hasil pemeriksaan silang Per Dosen tidak dapat dipastikan dari ringkasan UI ini.

## Kolom dan kecocokan parser

Parser yang ada memang mendukung format HTML ini:

| Data | Cara dikenali oleh parser | Temuan |
|---|---|---|
| Ruangan | Teks lokasi dalam sel; hanya nama eksplisit SW1/SW2 diterima | 28 baris diterima; 114 lokasi lain dikecualikan |
| Hari | Header tabel pertama, dipetakan ke nama dan nomor hari | Label hari terbaca pada struktur panel; jadwal yang accepted berhasil memperoleh hari |
| Waktu | Kolom waktu baris atau rentang waktu eksplisit dalam sel | Jadwal yang accepted lolos validasi format jam parser |
| Mata kuliah | Baris judul pertama dalam sel, marker `(T)`, `(P)`, atau `(T+P)` dilepas | Jadwal yang accepted memiliki judul mata kuliah |
| Kelas | Header kelas pada baris kedua header tabel, digabung dengan nomor semester panel | Jadwal yang accepted memiliki kelas peserta |
| Dosen | Marker `Tim:` dan `Hadir:`, dengan cross-check ke tabel `#pd` “Per Dosen” | File memiliki struktur `#pd`/blok dosen. Sebagian assignment dapat ditandai `needs_verification` oleh parser jika `Hadir` tidak eksplisit; jumlahnya tidak ditampilkan preview. |
| Tahun akademik / periode | Metadata dalam HTML; nilai output HTML juga dipasok parser | Sumber menunjukkan `2026/2027` dan `Ganjil`; sesuai default HTML parser |

Struktur HTML cocok dengan kontrak parser yang ada: panel semester, tabel dengan header hari dan kelas, rentang jam, informasi mata kuliah/kelas/ruangan, marker tim/kehadiran dosen, serta tabel silang dosen.

## Pencarian yang dilakukan

- Repository `C:\laragon\www\SIMLAB`, termasuk file tracked/untracked dan migration lokal; tidak ada salinan `jadwal.html` atau workbook jadwal di repository.
- Riwayat Git seluruh branch untuk `jadwal.html`, variasi nama schedule, HTML, XLS/XLSX, CSV, PDF, dan DOCX; tidak ditemukan file sumber jadwal di history.
- `C:\laragon\www` untuk file terkait di sekitar project.
- Folder `%USERPROFILE%\Downloads`, `Documents`, `Desktop`, `OneDrive\Downloads`, `OneDrive\Documents`, `OneDrive\Desktop`, dan `.codex\attachments` untuk ekstensi `.html`, `.htm`, `.xlsx`, `.xls`, `.csv`, `.json`, `.sql`, `.pdf`, dan `.docx`.
- Pencarian nama jadwal di direktori pengguna juga menemukan helper lokal `%USERPROFILE%\.gemini\antigravity\brain\<local-session>\scratch\parse_jadwal.py`, yaitu script, bukan file data sumber.
- CSV yang nama atau header-nya tidak terkait jadwal tidak diperlakukan sebagai sumber jadwal. Tidak ada kandidat PDF/DOCX dengan nama jadwal yang ditemukan di folder pencarian.

## Status keamanan dan import

- **PASS:** branch aktif tetap `fix/production-migration-reconciliation`.
- **PASS:** sumber asli tetap berada di lokasi semula; tidak ada file sumber yang diubah atau dihapus.
- **PASS:** preview menggunakan parser aplikasi pada browser lokal; preview ditutup tanpa menekan tombol simpan.
- **PASS:** tidak ada migration, seed, query write, atau import Supabase dijalankan.
- **PASS:** `.env.local` tidak dibaca.
- **NOT TESTED:** validasi lintas jadwal terhadap sumber akademik resmi terpisah dan pemeriksaan silang `crossCheckDiffs`/jumlah baris malformed, karena parser preview tidak menampilkan kedua ringkasan itu.

## Rekomendasi tahap import yang aman

1. Simpan salinan arsip `jadwal.html` di penyimpanan proyek yang disetujui pemilik; pertahankan hash di atas sebagai fingerprint sumber. Jangan mengubah file sumber.
2. Verifikasi 28 sesi accepted dan assignment dosen/kelas dengan pemilik jadwal, terutama baris yang parser tandai perlu verifikasi serta perbedaan tabel `#pd` bila ada.
3. Selesaikan blocker schema yang telah teramati pada runtime: `schedules.day_of_week` belum tersedia. Rekonsiliasi dan migrasikan hanya melalui proses database yang disetujui, setelah rehearsal pada database disposable dan review migration.
4. Setelah schema siap, lakukan preview ulang dan validasi konflik pada lingkungan disposable. Pastikan 13 sesi SW1, 15 sesi SW2, serta 114 pengecualian masih sama sebelum ada write.
5. Impor sebagai **draft**, room-specific, tanpa menerbitkan jadwal. Verifikasi total inserted/skipped/failed dan deduplikasi pada database uji; publikasi hanya setelah pengelola menyetujui.

Discovery ini tidak melakukan import. Tidak ada commit, push, deployment, migration, seed, atau perubahan Supabase.
