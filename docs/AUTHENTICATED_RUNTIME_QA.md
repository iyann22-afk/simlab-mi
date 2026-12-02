# SILABSMI — Authenticated Runtime QA

**Date:** 3 December 2026 (WIB)
**Branch:** `fix/production-migration-reconciliation`
**Authenticated role observed in UI:** Super Admin (identity details intentionally omitted)
**Overall:** **NOT READY** for operational demo/deployment. Some pages load, but the current backend schema produces visible errors for three directories and both room schedules.

## Test boundaries

- Vite ran locally at `http://127.0.0.1:5173/`; login was completed by the project owner in the browser. The same browser session remained active during route checks.
- `.env.local` was not read or printed. The exact Supabase project configured for the local runtime was not independently confirmed. Backend interactions from this QA were page data loads only; no database writes, migrations, seeds, booking submissions, or loan submissions were issued.
- No create, edit, import, delete, save, approval, or submit buttons were activated. Form submission and server-side mutation behavior are therefore **NOT TESTED**.
- Browser console error/warning logs were empty on every route visited. The UI itself displayed the schema errors listed below.
- Browser tooling did not expose raw HTTP response status/network details. Network status is **NOT TESTED**; no tokens, cookies, or credentials are included here.
- Allowed roles below are taken from the repository's route permission map (`src/App.tsx`, `src/utils/rbac.ts`). Runtime access was exercised only as Super Admin; other roles were not impersonated.

## Results by requested page

| Route/page | Opened? | Allowed role(s), per code | Data/API result | Main function checked without transaction | Runtime status |
|---|---|---|---|---|---|
| `/dashboard` | Yes | All roles | Dashboard rendered; summary counts were zero for assets, computers, active loans, pending requests, maintenance, and damage reports. No upcoming schedule was shown. Recent audit activity was present; personal identifiers omitted. | Read-only summary and navigation worked. | **PASS, limited** — empty operational counts. |
| `/dashboard/komputer` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Kaprodi, Kajur, Dosen | Empty state “Belum Ada Data Komputer”; no API/schema error shown. | List page and add-workstation control rendered; no write action tested. | **PARTIAL** — no workstation data. |
| `/dashboard/inventaris` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Kaprodi, Kajur | Empty state “Belum Ada Data Inventaris”; no API/schema error shown. | List page loaded; create/edit/import were not activated. | **PARTIAL** — no inventory data. |
| `/dashboard/mahasiswa` | Yes | Super Admin, Admin Lab | UI error: `PGRST205`, “Could not find the table `public.students` in the schema cache”; page explains directory migration is not available to the database. | Directory data and counts cannot load; create/import controls were visible but not used. | **FAIL — schema blocker.** |
| `/dashboard/dosen` | Yes | Super Admin, Admin Lab | UI error: `PGRST205`, “Could not find the table `public.lecturers` in the schema cache”; page explains migrations `0005`/`0006` are not available to the database. | Directory data and counts cannot load; create/import controls were visible but not used. | **FAIL — schema blocker.** |
| `/dashboard/teknisi` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Kaprodi, Kajur | UI error: `PGRST205`, “Could not find the table `public.technicians` in the schema cache”; page also displays an empty-state message. | Directory cannot load. Retry control visible; not activated. | **FAIL — schema blocker; error and empty state coexist.** |
| `/jadwal` | Yes | Public | Page loaded and displayed “Belum Ada Jadwal Sesuai Filter”; no API/schema message shown. | View modes and filters rendered; no booking or data mutation. | **PARTIAL** — no published schedule data visible. |
| `/dashboard/jadwal-sw1` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Kaprodi, Kajur, Dosen, Mahasiswa | UI error: `column schedules.day_of_week does not exist`. | Schedule page shell opened, but schedule data is unavailable. No schedule was saved. | **FAIL — schema blocker.** |
| `/dashboard/jadwal-sw2` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Kaprodi, Kajur, Dosen, Mahasiswa | Same UI error: `column schedules.day_of_week does not exist`. | Schedule page shell opened, but schedule data is unavailable. No schedule was saved. | **FAIL — schema blocker.** |
| `/dashboard/booking` | Yes | Super Admin, Admin Lab, Kepala Lab, Dosen | Booking page rendered with an “Ajukan Booking” control; no API/schema error shown. | Only page/form availability was checked. Submit was deliberately not activated. | **PARTIAL** — booking creation/validation not tested. |
| `/dashboard/peminjaman` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi, Dosen, Mahasiswa | Page loaded with empty state “Belum Ada Transaksi Peminjaman”; no API/schema error shown. | List page and request controls rendered. Submit deliberately not activated. | **PARTIAL** — no loan transaction was created; validation not tested. |
| `/dashboard/pengembalian` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi | Page loaded with empty state “Belum Ada Transaksi Peminjaman”; no API/schema error shown. | Empty return queue rendered; no return was processed. | **PARTIAL** — no eligible record to process. |
| `/dashboard/sop` | Yes | Super Admin, Admin Lab, Kepala Lab, Teknisi | Management page and existing draft entries rendered; no API/schema error shown. | Draft listing and available workflow controls rendered. No edit, review, archive, or delete action used. | **PARTIAL/PASS for read-only inspection** — workflow mutations not tested. |
| `/dashboard/pengaturan` | Yes | Super Admin | Master lab settings and rules form rendered; no API/schema error shown. | Existing values/forms loaded. Save controls were not activated. | **PARTIAL** — settings writes not tested. |
| `/dashboard/pengguna` | Yes | Super Admin | User management page rendered; no API/schema error shown. User names/emails are intentionally not recorded. | Page and status filter rendered. No role/status change was made. | **PARTIAL/PASS for read-only inspection** — user mutations not tested. |

## Findings and priority

| Priority | Finding | Evidence and likely cause | Recommended next action |
|---|---|---|---|
| **P0** | Student, lecturer, and technician directories cannot load. | Three separate `PGRST205` errors identify missing relations in the API schema cache: `public.students`, `public.lecturers`, and `public.technicians`. This indicates schema/migration mismatch or stale PostgREST schema cache; this QA did not distinguish between them. | Reconcile Production migration history/schema with the approved migration plan. Do not apply migrations from this QA. After authorized rollout, refresh/recheck schema cache and rerun read-only queries. |
| **P0** | SW1 and SW2 schedule management cannot load. | Both routes report missing `schedules.day_of_week`, a column used by the current schedule page/query. | Reconcile the deployed schema with the schedule migration and verify exact column/RPC compatibility before deployment. |
| **P1** | Technician directory displays an empty state in addition to its load error. | The same screen reports `PGRST205` and “Belum Ada Data Teknisi”. This may lead a demo viewer to interpret a schema failure as a genuinely empty directory. | Consider a separate UI error-state fix after the database blocker is resolved or confirmed. No code was changed in this QA. |
| **P1** | Operational data is sparse. | Dashboard inventory/computer/loan counts are zero; public schedule, inventory, and computer pages show empty states. | Confirm these are intentional current data conditions. Do not populate with fabricated records. |
| **P1** | Booking and loan mutations were not verified. | Their forms/actions were visible, but the user explicitly prohibited creating transactions. | Use an approved isolated test environment for mutation-flow testing; do not test by submitting to Production. |
| **P2** | Other roles and raw HTTP response details were not verified. | Only the active Super Admin session was exercised. Browser tooling in this run did not expose response status/body in a safe view. | Arrange role-specific test sessions and an authorized read-only network inspection with credentials/headers redacted. |

## Demo and deployment recommendation

- **Safe to demonstrate as read-only screens:** dashboard shell, computer/inventory empty states, public schedule empty state, SOP draft listing, settings form display, and user page display. Explain that counts/data are current runtime observations, not proof of completeness.
- **Do not demonstrate as working features:** student, lecturer, or technician directories; SW1/SW2 schedule management. Their current runtime errors are explicit schema blockers.
- **Do not claim booking or loan submission works:** no submit was performed, by design.
- **Recommendation:** **NOT READY** for operational demo/deployment until the missing directory tables and schedule column are reconciled and retested. No migration, seed, database change, commit, push, merge, or deployment was performed.
