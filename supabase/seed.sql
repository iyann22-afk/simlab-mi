-- SIMLAB MI Initial Seed Data (Master Data & Draft SOP Templates Only)
-- Catatan: Tidak mengarang jumlah perangkat, kapasitas, nama pejabat, nomor surat resmi, atau tanggal pengesahan.

insert into public.laboratories (code, name, building, floor, capacity, computer_count, description, operating_hours)
values
  (
    'SW1',
    'Laboratorium Software 1',
    'Gedung Seroja',
    'Lantai 2',
    null,
    null,
    'Laboratorium Software 1 Program Studi Manajemen Informatika, Politeknik Negeri Lampung. Data kapasitas dan jumlah unit diisi oleh pengelola melalui dashboard.',
    'Senin–Jumat, 07.30–16.00 WIB'
  ),
  (
    'SW2',
    'Laboratorium Software 2',
    'Gedung Seroja',
    'Lantai 2',
    null,
    null,
    'Laboratorium Software 2 Program Studi Manajemen Informatika, Politeknik Negeri Lampung. Data kapasitas dan jumlah unit diisi oleh pengelola melalui dashboard.',
    'Senin–Jumat, 07.30–16.00 WIB'
  )
on conflict (code) do nothing;

insert into public.inventory_categories (code, name, description, is_borrowable, sort_order)
values
  ('KOMP', 'Komputer', 'Unit PC workstation dan perangkat komputasi utama', false, 1),
  ('MON', 'Monitor', 'Layar display workstation dan presentasi', false, 2),
  ('PERF', 'Periferal', 'Keyboard, mouse, webcam, headset, dan perangkat pendukung', true, 3),
  ('JAR', 'Jaringan', 'Router, switch, access point, kabel LAN, dan perangkat jaringan', true, 4),
  ('HW', 'Hardware', 'Komponen perangkat keras, toolkit, dan laptop praktikum', true, 5),
  ('ELK', 'Elektronika', 'Multimeter, power supply, breadboard, dan alat ukur', true, 6),
  ('IOT', 'IoT', 'Arduino, ESP32, Raspberry Pi, sensor, dan aktuator', true, 7),
  ('ALAT', 'Alat Laboratorium', 'Peralatan penunjang operasional laboratorium', true, 8),
  ('FURN', 'Furnitur', 'Meja komputer, kursi, lemari alat, dan rak server', false, 9),
  ('SW', 'Software', 'Lisensi perangkat lunak dan media instalasi', false, 10),
  ('LAIN', 'Lainnya', 'Aset laboratorium kategori lainnya', true, 11)
on conflict (code) do nothing;

insert into public.sop_categories (code, name, description, sort_order)
values
  ('SOP-01', 'SOP Penggunaan Laboratorium', 'Tata cara masuk, penggunaan ruang, dan ketertiban umum laboratorium', 1),
  ('SOP-02', 'SOP Penggunaan Komputer', 'Prosedur menyalakan, mengoperasikan, dan mematikan workstation', 2),
  ('SOP-03', 'SOP Peminjaman Barang', 'Alur pengajuan, verifikasi stok, persetujuan, dan serah terima barang', 3),
  ('SOP-04', 'SOP Pengembalian Barang', 'Prosedur pemeriksaan kondisi dan pencatatan pengembalian alat', 4),
  ('SOP-05', 'SOP Praktik Hardware', 'Keselamatan kerja perakitan dan pengujian perangkat keras komputer', 5),
  ('SOP-06', 'SOP Praktik Elektronika dan IoT', 'Prosedur penggunaan mikrokontroler, sensor, dan catu daya', 6),
  ('SOP-07', 'SOP Pelaporan Kerusakan', 'Tata cara pelaporan kendala perangkat melalui helpdesk teknisi', 7),
  ('SOP-08', 'SOP Maintenance dan Perawatan', 'Prosedur pemeliharaan berkala dan perbaikan perangkat laboratorium', 8),
  ('SOP-09', 'SOP Penggunaan Jaringan', 'Ketentuan penggunaan akses jaringan lokal dan internet laboratorium', 9),
  ('SOP-10', 'SOP Keselamatan dan Keamanan Laboratorium', 'Prosedur K3, kelistrikan, evakuasi, dan keamanan aset ruang', 10)
on conflict (code) do nothing;

-- Template awal SOP seluruh kategori (wajib berstatus draft, tanpa nomor/tanggal resmi institusi)
insert into public.sop_documents (
  doc_code, title, category_id, laboratory_id, purpose, scope, person_in_charge,
  procedure_steps, version_number, status
)
select
  'DRAFT-' || c.code,
  'Draft Template: ' || c.name,
  c.id,
  null,
  'Template awal untuk disempurnakan Admin Laboratorium dan disahkan oleh Kepala Laboratorium sebelum diterbitkan.',
  'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Seroja Lantai 2)',
  'Admin Laboratorium / Teknisi',
  jsonb_build_array(
    'Lengkapi dasar kebijakan, tujuan, dan ruang lingkup resmi institusi.',
    'Susun langkah pelaksanaan operasional secara terurut dan terukur.',
    'Unggah dokumen PDF resmi yang telah direview jika tersedia.',
    'Ajukan dokumen untuk diperiksa dan disahkan oleh Kepala Laboratorium.'
  ),
  1,
  'draft'
from public.sop_categories c
on conflict (doc_code) do nothing;
