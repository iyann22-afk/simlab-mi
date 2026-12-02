# Dokumentasi Database & Keamanan — SIMLAB MI

## Migration
1. `supabase/migrations/202612020001_initial_schema.sql` — 26 tabel utama (Master Data, Inventaris, Transaksi, Operasional, SOP, Informasi, Sistem), enum, constraint, index, dan trigger `updated_at`.
2. `supabase/migrations/202612020002_rls_and_security.sql` — Row Level Security aktif di seluruh tabel, helper `current_app_role()` yang membaca tabel `profiles` (bukan `user_metadata`), guard anti-eskalasi role, RPC transaksional (`import_inventory_batch`, `transition_loan_status`, `transition_sop_status`, `get_public_lab_summary`, `bootstrap_first_super_admin`), serta policy Storage bucket `sop-pdfs` dan `lab-media`.
3. `supabase/seed.sql` — Master data Software 1 (`SW1`) & Software 2 (`SW2`) Gedung Seroja Lantai 2, 11 kategori inventaris, 10 kategori SOP, dan 10 template awal SOP berstatus `draft`.
