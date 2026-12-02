# Panduan Setup Lokal — SILABSMI (Sistem Informasi Laboratorium Software Prodi MI)

## Prasyarat
- Node.js >= 20
- npm >= 10
- Project Supabase (PostgreSQL + Auth + Storage)

## Langkah Setup
1. Instal dependency:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local` dan isi kredensial publik Supabase:
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxx
   ```
   > Jangan pernah menaruh `service_role` / secret key di `.env.local` atau kode frontend.
3. Untuk database lokal/disposable baru saja, jalankan SQL migration di SQL Editor database tersebut secara berurutan, kemudian jalankan seed:
   - `supabase/migrations/202612020001_initial_schema.sql`
   - `supabase/migrations/202612020002_rls_and_security.sql`
   - `supabase/migrations/202612020003_rename_building_sakura.sql`
   - `supabase/migrations/202612020004_official_sops.sql`
   - `supabase/migrations/202612020005_academic_directory.sql`
   - `supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql`
   - `supabase/seed.sql`
   > Jangan jalankan daftar ini langsung di Production. Riwayat migration remote belum cocok dengan file lokal; gunakan `docs/PRODUCTION_MIGRATION_RECONCILIATION.md` dan lakukan rekonsiliasi sebelum perubahan Production apa pun.
4. Deploy Edge Function untuk unduhan PDF SOP resmi secara publik (`verify_jwt = false` sudah disetel di `supabase/config.toml` karena pengunjung publik menggunakan publishable key tanpa user JWT):
   ```bash
   supabase functions deploy download-published-sop --no-verify-jwt
   ```
   > Variabel `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` otomatis tersedia pada runtime Supabase Edge Functions dan tidak pernah diekspos ke frontend.
5. Buat akun Super Admin pertama secara aman:
   - Buat user melalui Supabase Dashboard → Authentication → Users (catat alamat emailnya).
   - Buka **Supabase SQL Editor** dengan role default **`postgres`** (JANGAN memilih *Impersonate user*).
   - Jalankan query berikut:
     ```sql
     select public.bootstrap_first_super_admin('email-super-admin@polinela.ac.id');
     ```
   - Fungsi bersifat **sekali pakai** (ditolak permanen setelah ada 1 record `role = 'super_admin'`, termasuk jika akun tersebut dinonaktifkan) dan hak `EXECUTE` hanya dimiliki owner/`postgres` serta `service_role` (dicabut dari `PUBLIC`, `anon`, dan `authenticated`).
6. Jalankan aplikasi lokal:
   ```bash
   npm run dev
   ```
