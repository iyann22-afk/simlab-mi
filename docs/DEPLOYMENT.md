# Panduan Deployment — GitHub & Vercel

## Repository & Branch
- Repository target: `simlab-mi`
- Branch kerja: `feat/simlab-mi-mvp`

## Konfigurasi Vercel
1. Hubungkan repository GitHub `simlab-mi` ke project Vercel bernama `simlab-mi`.
2. Framework Preset: **Vite** (`npm run build`, output `dist`).
3. Tambahkan Environment Variables pada Vercel Project Settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. File `vercel.json` sudah menyiapkan rewrite SPA agar seluruh route (`/profil`, `/sop`, `/dashboard/*`, dll.) dapat diakses langsung.
