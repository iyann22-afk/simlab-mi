# Panduan Setup Lokal — SIMLAB MI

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
3. Jalankan SQL migration di Supabase SQL Editor secara berurutan:
   - `supabase/migrations/202612020001_initial_schema.sql`
   - `supabase/migrations/202612020002_rls_and_security.sql`
   - `supabase/seed.sql`
4. Deploy Edge Function untuk unduhan PDF SOP resmi secara publik:
   - `supabase functions deploy download-published-sop`
5. Buat akun Super Admin pertama secara aman:
   - Buat user melalui Supabase Dashboard → Authentication → Users.
   - Jalankan di SQL Editor:
     ```sql
     select public.bootstrap_first_super_admin('email-super-admin@polinela.ac.id');
     ```
5. Jalankan aplikasi lokal:
   ```bash
   npm run dev
   ```
