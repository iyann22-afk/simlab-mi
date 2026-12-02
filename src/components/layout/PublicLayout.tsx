import { Outlet } from 'react-router-dom';
import { PublicNavbar } from './PublicNavbar';
import { PublicFooter } from './PublicFooter';
import { SupabaseConnectionBanner } from '../../components/common/StateViews';

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#050a14] text-slate-100">
      <SupabaseConnectionBanner />
      <PublicNavbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}
