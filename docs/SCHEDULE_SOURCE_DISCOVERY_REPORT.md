# SILABSMI — Schedule Source Discovery

**Tanggal:** 3 Desember 2026 WIB
**Branch:** `fix/production-migration-reconciliation`
**Hasil:** Jadwal diproses dengan parser aplikasi. Salinan `jadwal.html` yang sempat berada di `public/` dipindahkan tanpa perubahan ke `private-import-sources/`, di luar web-served directory dan diabaikan Git. SHA-256 cocok dengan fingerprint sumber yang dicatat sebelumnya. Tidak ada data yang disimpan ke Supabase.

## Sumber resmi yang ditemukan

| Nama dan lokasi | Format / ukuran | Bukti identitas |
|---|---|---|
| `%USERPROFILE%\OneDrive\Downloads\jadwal.html` (sumber lokal) | HTML, 62.306 byte (62.300 karakter setelah dibaca sebagai teks) | SHA-256 `D26FC06EE03EB8FCE9468FB3D9FAF3B4B925B44EF54DCB209B008513FFC969B1`; waktu modifikasi lokal 2 Desember 2026 18:58:39 WIB |
| `private-import-sources\jadwal.html` (salinan lokal yang dipindahkan dari `public/`) | HTML, fingerprint sama dengan sumber lokal | SHA-256 diverifikasi cocok dengan fingerprint di atas; file tidak diubah |

File memuat panel sumber `p1`, `p3`, `p5`, label tahun akademik `2026/2027`, dan periode `Ganjil`. Parser memetakan panel tersebut ke semester angka 1, 3, dan 5; tahun angkatan untuk masing-masing panel ditentukan oleh mapping parser yang sudah ada. File tidak diedit, dipindahkan, atau disalin ke repository.

## Dry-run parser

File diproses dengan fungsi aplikasi `parseJadwalHtml`; tombol **Simpan Draf** tidak ditekan.

| Hasil parser | Jumlah |
|---|---:|
| Diterima untuk SW1 | 13 |
| Diterima untuk SW2 | 15 |
| Total diterima SW1 + SW2 | **28** |
| Dikecualikan karena lokasi di luar SW1/SW2 | 114 |
| Deduplikasi gabungan | 0 |
| `crossCheckDiffs` | 0 |
| Baris `needs_verification` | 9 (SW1 4, SW2 5) |

Hasil accepted dipisahkan per ruangan; tidak ada sesi dari lokasi lain yang masuk ke hitungan SW1/SW2. Parser tidak melaporkan counter khusus untuk baris malformed yang dilewati. `crossCheckDiffs` bernilai nol, tetapi sembilan assignment tetap perlu verifikasi; hasil parser bukan pengganti persetujuan pemilik jadwal atau validasi konflik database.

## Kolom dan kecocokan parser

Parser yang ada memang mendukung format HTML ini:

| Data | Cara dikenali oleh parser | Temuan |
|---|---|---|
| Ruangan | Teks lokasi dalam sel; hanya nama eksplisit SW1/SW2 diterima | 28 baris diterima; 114 lokasi lain dikecualikan |
| Hari | Header tabel pertama, dipetakan ke nama dan nomor hari | Label hari terbaca pada struktur panel; jadwal yang accepted berhasil memperoleh hari |
| Waktu | Kolom waktu baris atau rentang waktu eksplisit dalam sel | Jadwal yang accepted lolos validasi format jam parser |
| Mata kuliah | Baris judul pertama dalam sel, marker `(T)`, `(P)`, atau `(T+P)` dilepas | Jadwal yang accepted memiliki judul mata kuliah |
| Kelas | Header kelas pada baris kedua header tabel, digabung dengan nomor semester panel | Jadwal yang accepted memiliki kelas peserta |
| Dosen | Marker `Tim:` dan `Hadir:`, dengan cross-check ke tabel `#pd` “Per Dosen” | `crossCheckDiffs` berjumlah 0; sembilan assignment masih ditandai `needs_verification` (SW1 4, SW2 5) dan perlu verifikasi pemilik jadwal. |
| Tahun akademik / periode | Metadata dalam HTML; nilai output HTML juga dipasok parser | Sumber menunjukkan `2026/2027` dan `Ganjil`; sesuai default HTML parser |

Struktur HTML cocok dengan kontrak parser yang ada: panel semester, tabel dengan header hari dan kelas, rentang jam, informasi mata kuliah/kelas/ruangan, marker tim/kehadiran dosen, serta tabel silang dosen.

## Pencarian yang dilakukan

- Pemeriksaan awal repository tidak menemukan sumber jadwal. Setelah pengguna menunjukkan file yang ada di `public/`, salinan tersebut dipindahkan ke `private-import-sources\jadwal.html` dan fingerprint-nya diverifikasi.
- Riwayat Git seluruh branch untuk `jadwal.html`, variasi nama schedule, HTML, XLS/XLSX, CSV, PDF, dan DOCX; tidak ditemukan file sumber jadwal di history.
- `C:\laragon\www` untuk file terkait di sekitar project.
- Folder `%USERPROFILE%\Downloads`, `Documents`, `Desktop`, `OneDrive\Downloads`, `OneDrive\Documents`, `OneDrive\Desktop`, dan `.codex\attachments` untuk ekstensi `.html`, `.htm`, `.xlsx`, `.xls`, `.csv`, `.json`, `.sql`, `.pdf`, dan `.docx`.
- Pencarian nama jadwal di direktori pengguna juga menemukan helper lokal `%USERPROFILE%\.gemini\antigravity\brain\<local-session>\scratch\parse_jadwal.py`, yaitu script, bukan file data sumber.
- CSV yang nama atau header-nya tidak terkait jadwal tidak diperlakukan sebagai sumber jadwal. Tidak ada kandidat PDF/DOCX dengan nama jadwal yang ditemukan di folder pencarian.

## Status keamanan dan import

- **PASS:** branch aktif tetap `fix/production-migration-reconciliation`.
- **PASS:** sumber OneDrive tetap berada di lokasi semula; salinan dari `public/` dipindahkan tanpa perubahan ke direktori lokal yang tidak web-served dan diabaikan Git.
- **PASS:** parser aplikasi menghasilkan 13 sesi SW1 dan 15 sesi SW2; tidak ada tombol simpan/import yang ditekan.
- **PASS:** tidak ada file `.html`, `.htm`, atau `.docx` sumber di `public/` setelah pemindahan.
- **PASS:** tidak ada migration, seed, query write, atau import Supabase dijalankan.
- **PASS:** `.env.local` tidak dibaca.
- **NOT TESTED:** konflik jadwal terhadap database disposable dan verifikasi manual sembilan assignment `needs_verification`; database Production tidak disentuh.

## Rekomendasi tahap import yang aman

1. Pertahankan sumber asli dan salinan lokal privat; gunakan fingerprint di atas untuk memastikan file tidak berubah. Jangan memindahkan sumber ke `public/`.
2. Verifikasi 28 sesi accepted dan assignment dosen/kelas dengan pemilik jadwal, terutama sembilan baris `needs_verification`.
3. Selesaikan blocker schema yang telah teramati pada runtime: `schedules.day_of_week` belum tersedia. Rekonsiliasi dan migrasikan hanya melalui proses database yang disetujui, setelah rehearsal pada database disposable dan review migration.
4. Setelah schema siap, lakukan preview ulang dan validasi konflik pada lingkungan disposable. Pastikan 13 sesi SW1, 15 sesi SW2, serta 114 pengecualian masih sama sebelum ada write.
5. Impor sebagai **draft**, room-specific, tanpa menerbitkan jadwal. Verifikasi total inserted/skipped/failed dan deduplikasi pada database uji; publikasi hanya setelah pengelola menyetujui.

Discovery ini tidak melakukan import. Tidak ada commit, push, deployment, migration, seed, atau perubahan Supabase.
