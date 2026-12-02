import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LabFilterProvider } from './contexts/LabFilterContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

import { HomePage } from './pages/public/HomePage';
import { ProfilPage } from './pages/public/ProfilPage';
import { FasilitasPage } from './pages/public/FasilitasPage';
import { OrganisasiPage } from './pages/public/OrganisasiPage';
import { JadwalPage } from './pages/public/JadwalPage';
import { PengumumanPage } from './pages/public/PengumumanPage';
import { SopPublicPage } from './pages/public/SopPublicPage';
import { LayananPage } from './pages/public/LayananPage';
import { LoginPage } from './pages/auth/LoginPage';

import { DashboardOverviewPage } from './pages/admin/DashboardOverviewPage';
import { InventoryPage } from './pages/admin/InventoryPage';
import { InventoryImportPage } from './pages/admin/InventoryImportPage';
import { ComputersPage } from './pages/admin/ComputersPage';
import { LoansPage } from './pages/admin/LoansPage';
import { SchedulesPage } from './pages/admin/SchedulesPage';
import { BookingsPage } from './pages/admin/BookingsPage';
import { SopManagementPage } from './pages/admin/SopManagementPage';
import {
  OrganizationAdminPage,
  SettingsPage,
  TechniciansPage,
  UsersPage,
} from './pages/admin/UsersAndSettingsPages';
import {
  CategoriesPage,
  HelpdeskPage,
  MaintenancePage,
  SoftwareCatalogPage,
} from './pages/admin/OperationalExtrasPages';
import {
  AnnouncementsAdminPage,
  AuditLogPage,
  GalleriesAdminPage,
  MaterialsPage,
  ReportsPage,
} from './pages/admin/ContentAndReportsPages';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LabFilterProvider>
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

            {/* Protected dashboard routes */}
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
        </LabFilterProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
