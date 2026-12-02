/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { EraporProvider, useErapor } from './context/EraporContext';
import { ConfirmModal, ToastStack } from './components/common/UIPrimitives';
import { AuthPortal } from './components/auth/AuthPortal';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { DataMasterView } from './components/modules/DataMasterView';
import { PesertaDidikView } from './components/modules/PesertaDidikView';
import { RombelView, TutorView } from './components/modules/TutorRombelView';
import { KurikulumView, MataPelajaranView } from './components/modules/KurikulumMapelView';
import { InputNilaiView, RekapNilaiView } from './components/modules/PenilaianView';
import {
  CatatanPerkembanganView,
  KehadiranView,
} from './components/modules/KehadiranCatatanView';
import {
  ERaporView,
  LaporanView,
  LegerNilaiView,
} from './components/modules/RaporLegerView';
import {
  ManajemenPenggunaView,
  PengaturanView,
} from './components/modules/PengaturanPenggunaView';
import { canAccessMenu } from './config/rbac';

const ActiveModuleRouter: React.FC = () => {
  const { activeMenu, session } = useErapor();

  if (!session || !canAccessMenu(session.user.role, activeMenu)) {
    return <DashboardView />;
  }

  switch (activeMenu) {
    case 'dashboard':
      return <DashboardView />;
    case 'data_master':
      return <DataMasterView />;
    case 'peserta_didik':
      return <PesertaDidikView />;
    case 'tutor':
      return <TutorView />;
    case 'rombel':
      return <RombelView />;
    case 'kurikulum':
      return <KurikulumView />;
    case 'mata_pelajaran':
      return <MataPelajaranView />;
    case 'input_nilai':
      return <InputNilaiView />;
    case 'rekap_nilai':
      return <RekapNilaiView />;
    case 'kehadiran':
      return <KehadiranView />;
    case 'catatan_perkembangan':
      return <CatatanPerkembanganView />;
    case 'e_rapor':
      return <ERaporView />;
    case 'leger_nilai':
      return <LegerNilaiView />;
    case 'cetak_rapor':
      return <ERaporView printModeOnly />;
    case 'laporan':
      return <LaporanView />;
    case 'pengaturan':
      return <PengaturanView />;
    case 'manajemen_pengguna':
      return <ManajemenPenggunaView />;
    default:
      return <DashboardView />;
  }
};

const MainGate: React.FC = () => {
  const { googleTokenReady, session, needsSetup, needsInitialAdmin } = useErapor();

  if (!googleTokenReady || needsSetup || needsInitialAdmin || !session) {
    return <AuthPortal />;
  }

  return (
    <AppShell>
      <ActiveModuleRouter />
    </AppShell>
  );
};

export default function App() {
  return (
    <EraporProvider>
      <MainGate />
      <ConfirmModal />
      <ToastStack />
    </EraporProvider>
  );
}
