-- Menyesuaikan kategori dan dokumen SOP resmi yang dijalankan pada Laboratorium Software
do $$
begin
  insert into public.sop_categories (code, name, description, sort_order)
  values
    ('SOP-LAB-01', 'SOP Pemakaian Komputer Saat Praktikum', 'Prosedur penggunaan komputer laboratorium pada saat kegiatan praktikum berlangsung', 11),
    ('SOP-LAB-02', 'SOP Mengakhiri Penggunaan Komputer', 'Prosedur penyelesaian penggunaan perangkat komputer, pengisian form pemakaian, dan kerapian ruang', 12),
    ('SOP-LAB-03', 'SOP Peminjaman Ruangan', 'Prosedur peminjaman ruangan untuk perkuliahan tidak terjadwal, ujian pegawai, seminar TA, seminar PUM, dan kegiatan lainnya', 13),
    ('SOP-LAB-04', 'SOP Pemeriksaan Perangkat oleh Teknisi', 'Prosedur pemeriksaan histori perangkat, perawatan, dan pengajuan penggantian atau penambahan alat', 14)
  on conflict (code) do nothing;

  if exists (
    select 1 from public.sop_documents
    where doc_code in ('SOP-LAB-01', 'SOP-LAB-02', 'SOP-LAB-03', 'SOP-LAB-04')
  ) then
    raise warning 'Existing SOP-LAB documents were preserved; review their content before any manual update.';
  end if;

  insert into public.sop_documents (
    doc_code, title, category_id, laboratory_id, purpose, scope, person_in_charge,
    related_equipment, related_documents, procedure_steps, version_number, status, published_at
  )
  values
    (
      'SOP-LAB-01',
      'SOP Pemakaian Komputer pada Saat Praktikum',
      (select id from public.sop_categories where code = 'SOP-LAB-01'),
      null,
      'Menjadi pedoman penggunaan komputer di Laboratorium Software saat praktikum agar kegiatan berjalan tertib dan kondisi perangkat tetap terpantau.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Pengguna Laboratorium & Teknisi Laboratorium',
      'CPU, Monitor, Keyboard, Mouse, Meja, Kursi',
      null,
      jsonb_build_array(
        'Pengguna masuk sesuai dengan jadwal perkuliahan.',
        'Pengguna duduk pada tempat praktikum.',
        'Pengguna membersihkan lingkungan kerja (CPU, Keyboard, Monitor, Mouse, Meja, dan Kursi).',
        'Pengguna memeriksa perangkat yang digunakan.',
        'Pengguna menggunakan komputer.',
        'Pengguna melaporkan ke teknisi laboratorium jika terjadi gangguan atau kerusakan.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-02',
      'SOP Mengakhiri Penggunaan Komputer',
      (select id from public.sop_categories where code = 'SOP-LAB-02'),
      null,
      'Memastikan seluruh perangkat komputer dimatikan dengan prosedur yang benar, ruang kembali rapi, dan pemakaian tercatat pada Form Pemakaian Laboratorium Online.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Pengguna Laboratorium',
      'Komputer Workstation, Meja, Kursi, Form Pemakaian Laboratorium Online',
      'Form Pemakaian Laboratorium Online',
      jsonb_build_array(
        'Pengguna mematikan semua aplikasi yang digunakan.',
        'Pengguna mematikan perangkat dengan prosedur yang baik.',
        'Pengguna merapikan meja, kursi, mouse, keyboard, dan monitor.',
        'Pengguna mengisi Form Pemakaian Laboratorium Online dengan mengunjungi link yang sudah disediakan.',
        'Pengguna meninggalkan ruangan laboratorium tanpa meninggalkan sampah ataupun barang miliknya.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-03',
      'SOP Peminjaman Ruangan (Perkuliahan Tidak Terjadwal, Ujian Pegawai, Seminar TA, Seminar PUM, dll)',
      (select id from public.sop_categories where code = 'SOP-LAB-03'),
      null,
      'Mengatur alur pengecekan slot jadwal, pengisian form peminjaman ruangan, persetujuan Kepala Lab, dan tindak lanjut balasan oleh Teknisi.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Kepala Laboratorium & Teknisi Laboratorium',
      'Ruang Laboratorium Software 1 & 2, Form Peminjaman Laboratorium Online',
      'Form Peminjaman Laboratorium Online, Surat Permohonan',
      jsonb_build_array(
        'Pengguna memeriksa jadwal peminjaman yang tersedia di link online Form Peminjaman Laboratorium.',
        'Pengguna mengisi slot yang kosong di Form Peminjaman Laboratorium.',
        'Kepala Lab menyetujui atau menolak surat permohonan.',
        'Jika disetujui, pengguna menyiapkan segala hal yang dibutuhkan saat hari peminjaman.',
        'Jika tidak disetujui, Teknisi membuat e-mail balasan kepada peminjam.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-04',
      'SOP Pemeriksaan Perangkat oleh Teknisi',
      (select id from public.sop_categories where code = 'SOP-LAB-04'),
      null,
      'Menjamin pemeriksaan berkala, perawatan, serta pengajuan penggantian atau penambahan perangkat laboratorium berjalan terdokumentasi hingga ke UTP LAB Polinela.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Teknisi Laboratorium & Kepala Laboratorium',
      'Workstation, Perangkat Jaringan, Perangkat Pendukung Laboratorium',
      'Form Pemakaian Laboratorium Online, Daftar Pengajuan Alat, Surat Pengajuan Alat ke UTP LAB Polinela',
      jsonb_build_array(
        'Teknisi melihat history perangkat melalui Form Pemakaian Laboratorium Online atau langsung memeriksa keadaan di laboratorium.',
        'Teknisi melakukan perawatan (penggantian, upgrade, dll) sesuai dengan catatan kerusakan pada Form Pemakaian Laboratorium Online maupun laporan secara lisan.',
        'Jika dibutuhkan penggantian atau penambahan perangkat, Teknisi mengajukan daftar pengajuan alat ke Kepala Lab. Kemudian Kepala Lab memeriksa, menerima atau menolak. Jika diterima, maka Kepala Lab mengajukan surat pengajuan alat ke UTP LAB Polinela.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    )
  on conflict (doc_code) do nothing;
end
$$;
