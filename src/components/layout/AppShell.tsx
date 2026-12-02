import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  NotebookPen,
  PenSquare,
  Printer,
  RefreshCw,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { NAV_ITEMS, canAccessMenu } from '../../config/rbac';
import { useErapor } from '../../context/EraporContext';
import { NavMenuKey } from '../../types/erapor';
import { DriveImage } from '../common/UIPrimitives';

const MENU_ICONS: Record<NavMenuKey, React.FC<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  data_master: Building2,
  peserta_didik: GraduationCap,
  tutor: Users,
  rombel: Layers,
  kurikulum: BookOpen,
  mata_pelajaran: FileText,
  input_nilai: PenSquare,
  rekap_nilai: ClipboardCheck,
  kehadiran: CalendarCheck,
  catatan_perkembangan: NotebookPen,
  e_rapor: Award,
  leger_nilai: FileSpreadsheet,
  cetak_rapor: Printer,
  laporan: BarChart3,
  pengaturan: Settings,
  manajemen_pengguna: Shield,
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    session,
    activeMenu,
    setActiveMenu,
    identitas,
    activeTahun,
    isLoadingDb,
    isSyncing,
    refreshDatabase,
    logoutAll,
    logoutEraporAccountOnly,
    requestConfirm,
  } = useErapor();

  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleMenus = NAV_ITEMS.filter((item) =>
    canAccessMenu(session?.user.role, item.key)
  );

  const currentNav = NAV_ITEMS.find((n) => n.key === activeMenu);

  const handleLogoutClick = () => {
    requestConfirm({
      title: 'Keluar dari E-Rapor?',
      message:
        'Pilih Konfirmasi untuk mengakhiri sesi akun E-Rapor Anda dan menutup akses Google Workspace pada perangkat ini.',
      confirmLabel: 'Logout',
      onConfirm: async () => {
        await logoutAll();
      },
    });
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full bg-[#0F2744] text-slate-200">
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center gap-3 shrink-0">
        <div className="w-10 h-10 bg-white rounded-lg p-1 shrink-0 flex items-center justify-center">
          <DriveImage
            fileId={identitas.logo_id}
            fallbackSrc="/assets/aistudio/image_cca7e989.png"
            alt="Logo Lembaga"
            className="w-full h-full object-contain"
          />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold text-white truncate leading-tight">
            E-RAPOR PAKET A
          </p>
          <p className="text-[11px] text-amber-300 truncate mt-0.5">
            {identitas.nama_lembaga || 'UPTD SPNF SKB Kab. Gianyar'}
          </p>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {visibleMenus.map((item) => {
          const Icon = MENU_ICONS[item.key];
          const isActive = activeMenu === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setActiveMenu(item.key);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                isActive
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Logout Menu (Item 18) */}
      <div className="p-3 border-t border-white/10 space-y-1.5 shrink-0">
        <button
          type="button"
          onClick={logoutEraporAccountOnly}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="truncate">Ganti Pengguna E-Rapor</span>
        </button>
        <button
          type="button"
          onClick={handleLogoutClick}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-200 hover:bg-red-600/20 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span className="truncate">Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb/Context on left, 1-2 actions on right */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 truncate">
                {currentNav?.label || 'Dashboard'}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="hidden sm:inline text-xs text-slate-500 truncate">
                TP {activeTahun?.tahun_pelajaran || '-'} · Semester{' '}
                {activeTahun?.semester || '-'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-right">
              <div className="text-xs leading-tight">
                <p className="font-semibold text-slate-900 truncate max-w-[180px]">
                  {session?.user.nama}
                </p>
                <p className="text-slate-500">{session?.user.role}</p>
              </div>
              <DriveImage
                fileId={session?.user.foto_id}
                initials={session?.user.nama}
                alt={session?.user.nama || 'Pengguna'}
                className="w-8 h-8 rounded-full object-cover border border-slate-200"
              />
            </div>

            <button
              type="button"
              disabled={isLoadingDb || isSyncing}
              onClick={refreshDatabase}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Sinkronkan ulang data dari Google Sheets"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingDb || isSyncing ? 'animate-spin text-blue-700' : ''}`}
              />
              <span className="hidden sm:inline">Sinkronkan Sheets</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
