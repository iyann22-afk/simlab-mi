import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LabFilterProvider } from './contexts/LabFilterContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { LoadingState } from './components/common/StateViews';

import { HomePage } from './pages/public/HomePage';
import { ProfilPage } from './pages/public/ProfilPage';
import { FasilitasPage } from './pages/public/FasilitasPage';
import { OrganisasiPage } from './pages/public/OrganisasiPage';
import { JadwalPage } from './pages/public/JadwalPage';
import { PengumumanPage } from './pages/public/PengumumanPage';
import { SopPublicPage } from './pages/public/SopPublicPage';
import { LayananPage } from './pages/public/LayananPage';
import { LoginPage } from './pages/auth/LoginPage';

const DashboardLayout = lazy(() =>
  import('./components/layout/DashboardLayout').then((m) => ({ default: m.DashboardLayout }))
);
const DashboardOverviewPage = lazy(() =>
  import('./pages/admin/DashboardOverviewPage').then((m) => ({ default: m.DashboardOverviewPage }))
);
const InventoryPage = lazy(() =>
  import('./pages/admin/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const InventoryImportPage = lazy(() =>
  import('./pages/admin/InventoryImportPage').then((m) => ({ default: m.InventoryImportPage }))
);
const ComputersPage = lazy(() =>
  import('./pages/admin/ComputersPage').then((m) => ({ default: m.ComputersPage }))
);
const LoansPage = lazy(() =>
  import('./pages/admin/LoansPage').then((m) => ({ default: m.LoansPage }))
);
const SchedulesPage = lazy(() =>
  import('./pages/admin/SchedulesPage').then((m) => ({ default: m.SchedulesPage }))
);
const BookingsPage = lazy(() =>
  import('./pages/admin/BookingsPage').then((m) => ({ default: m.BookingsPage }))
);
const SopManagementPage = lazy(() =>
  import('./pages/admin/SopManagementPage').then((m) => ({ default: m.SopManagementPage }))
);
const OrganizationAdminPage = lazy(() =>
  import('./pages/admin/UsersAndSettingsPages').then((m) => ({ default: m.OrganizationAdminPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/admin/UsersAndSettingsPages').then((m) => ({ default: m.SettingsPage }))
);
const TechniciansPage = lazy(() =>
  import('./pages/admin/UsersAndSettingsPages').then((m) => ({ default: m.TechniciansPage }))
);
const UsersPage = lazy(() =>
  import('./pages/admin/UsersAndSettingsPages').then((m) => ({ default: m.UsersPage }))
);
const CategoriesPage = lazy(() =>
  import('./pages/admin/OperationalExtrasPages').then((m) => ({ default: m.CategoriesPage }))
);
const HelpdeskPage = lazy(() =>
  import('./pages/admin/OperationalExtrasPages').then((m) => ({ default: m.HelpdeskPage }))
);
const MaintenancePage = lazy(() =>
  import('./pages/admin/OperationalExtrasPages').then((m) => ({ default: m.MaintenancePage }))
);
const SoftwareCatalogPage = lazy(() =>
  import('./pages/admin/OperationalExtrasPages').then((m) => ({ default: m.SoftwareCatalogPage }))
);
const AnnouncementsAdminPage = lazy(() =>
  import('./pages/admin/ContentAndReportsPages').then((m) => ({ default: m.AnnouncementsAdminPage }))
);
const AuditLogPage = lazy(() =>
  import('./pages/admin/ContentAndReportsPages').then((m) => ({ default: m.AuditLogPage }))
);
const GalleriesAdminPage = lazy(() =>
  import('./pages/admin/ContentAndReportsPages').then((m) => ({ default: m.GalleriesAdminPage }))
);
const MaterialsPage = lazy(() =>
  import('./pages/admin/ContentAndReportsPages').then((m) => ({ default: m.MaterialsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/admin/ContentAndReportsPages').then((m) => ({ default: m.ReportsPage }))
);
const StudentsPage = lazy(() =>
  import('./pages/admin/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);
const LecturersPage = lazy(() =>
  import('./pages/admin/LecturersPage').then((m) => ({ default: m.LecturersPage }))
);
const LabSchedulePage = lazy(() =>
  import('./pages/admin/LabSchedulePage').then((m) => ({ default: m.LabSchedulePage }))
);

function RouteLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <LoadingState message="Memuat modul..." />
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LabFilterProvider>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public routes */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/profil" element={<ProfilPage />} />
                <Route path="/fasilitas" element={<FasilitasPage />} />
                <Route path="/organisasi" element={<OrganisasiPage />} />
                <Route path="/jadwal" element={<JadwalPage />} />
                <Route path="/pengumuman" element={<PengumumanPage />} />
                <Route path="/sop" element={<SopPublicPage />} />
                <Route path="/layanan" element={<LayananPage />} />
                <Route path="/login" element={<LoginPage />} />
              </Route>

              {/* Protected dashboard routes (lazy loaded) */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute permission="dashboard.view">
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardOverviewPage />} />
                <Route
                  path="inventaris"
                  element={
                    <ProtectedRoute permission="inventory.view">
                      <InventoryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="kategori"
                  element={
                    <ProtectedRoute permission="inventory.view">
                      <CategoriesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="import"
                  element={
                    <ProtectedRoute permission="inventory.import">
                      <InventoryImportPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="komputer"
                  element={
                    <ProtectedRoute permission="computers.view">
                      <ComputersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="software"
                  element={
                    <ProtectedRoute permission="computers.view">
                      <SoftwareCatalogPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="peminjaman"
                  element={
                    <ProtectedRoute permission="loans.request">
                      <LoansPage mode="peminjaman" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="pengembalian"
                  element={
                    <ProtectedRoute permission="loans.process">
                      <LoansPage mode="pengembalian" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jadwal-praktikum"
                  element={
                    <ProtectedRoute permission="schedules.view">
                      <SchedulesPage mode="praktikum" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jadwal-sw1"
                  element={
                    <ProtectedRoute permission="schedules.view">
                      <LabSchedulePage labCode="SW1" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jadwal-sw2"
                  element={
                    <ProtectedRoute permission="schedules.view">
                      <LabSchedulePage labCode="SW2" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="jadwal-ta"
                  element={
                    <ProtectedRoute permission="schedules.view">
                      <SchedulesPage mode="ta" />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="booking"
                  element={
                    <ProtectedRoute permission="bookings.request">
                      <BookingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="organisasi"
                  element={
                    <ProtectedRoute permission="organization.write">
                      <OrganizationAdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="teknisi"
                  element={
                    <ProtectedRoute permission="inventory.view">
                      <TechniciansPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="maintenance"
                  element={
                    <ProtectedRoute permission="maintenance.write">
                      <MaintenancePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="helpdesk"
                  element={
                    <ProtectedRoute permission="helpdesk.report">
                      <HelpdeskPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="sop"
                  element={
                    <ProtectedRoute permission="sop.view_drafts">
                      <SopManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="materi"
                  element={
                    <ProtectedRoute permission="schedules.view">
                      <MaterialsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="pengumuman"
                  element={
                    <ProtectedRoute permission="announcements.write">
                      <AnnouncementsAdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="galeri"
                  element={
                    <ProtectedRoute permission="announcements.write">
                      <GalleriesAdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="laporan"
                  element={
                    <ProtectedRoute permission="reports.view">
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="mahasiswa"
                  element={
                    <ProtectedRoute permission="directory.view">
                      <StudentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="dosen"
                  element={
                    <ProtectedRoute permission="directory.view">
                      <LecturersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="pengguna"
                  element={
                    <ProtectedRoute permission="users.manage">
                      <UsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="audit-log"
                  element={
                    <ProtectedRoute permission="audit.view">
                      <AuditLogPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="pengaturan"
                  element={
                    <ProtectedRoute permission="settings.manage">
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </LabFilterProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
