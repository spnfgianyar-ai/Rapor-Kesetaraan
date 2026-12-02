import { NavMenuKey, UserRole } from '../types/erapor';

export interface NavItemConfig {
  key: NavMenuKey;
  label: string;
  section: string;
}

export const NAV_ITEMS: NavItemConfig[] = [
  { key: 'dashboard', label: 'Dashboard', section: 'Utama' },
  { key: 'data_master', label: 'Data Master', section: 'Master Lembaga' },
  { key: 'peserta_didik', label: 'Data Peserta Didik', section: 'Master Lembaga' },
  { key: 'tutor', label: 'Data Tutor', section: 'Master Lembaga' },
  { key: 'rombel', label: 'Rombongan Belajar', section: 'Master Lembaga' },
  { key: 'kurikulum', label: 'Kurikulum', section: 'Kurikulum & Mapel' },
  { key: 'mata_pelajaran', label: 'Mata Pelajaran', section: 'Kurikulum & Mapel' },
  { key: 'input_nilai', label: 'Input Nilai', section: 'Asesmen & Nilai' },
  { key: 'rekap_nilai', label: 'Rekap Nilai', section: 'Asesmen & Nilai' },
  { key: 'kehadiran', label: 'Kehadiran', section: 'Wali & Kokurikuler' },
  { key: 'catatan_perkembangan', label: 'Catatan Perkembangan', section: 'Wali & Kokurikuler' },
  { key: 'e_rapor', label: 'E-Rapor', section: 'Pelaporan Rapor' },
  { key: 'leger_nilai', label: 'Leger Nilai', section: 'Pelaporan Rapor' },
  { key: 'cetak_rapor', label: 'Cetak Rapor', section: 'Pelaporan Rapor' },
  { key: 'laporan', label: 'Laporan', section: 'Pelaporan Rapor' },
  { key: 'pengaturan', label: 'Pengaturan', section: 'Administrasi Sistem' },
  { key: 'manajemen_pengguna', label: 'Manajemen Pengguna', section: 'Administrasi Sistem' },
];

export const ROLE_PERMISSIONS: Record<UserRole, NavMenuKey[]> = {
  'Super Administrator': NAV_ITEMS.map((n) => n.key),
  Administrator: [
    'dashboard',
    'data_master',
    'peserta_didik',
    'tutor',
    'rombel',
    'kurikulum',
    'mata_pelajaran',
    'input_nilai',
    'rekap_nilai',
    'kehadiran',
    'catatan_perkembangan',
    'e_rapor',
    'leger_nilai',
    'cetak_rapor',
    'laporan',
  ],
  'Kepala Satuan Pendidikan': [
    'dashboard',
    'rekap_nilai',
    'e_rapor',
    'leger_nilai',
    'cetak_rapor',
    'laporan',
  ],
  'Tutor/Pendidik': [
    'dashboard',
    'peserta_didik',
    'input_nilai',
    'rekap_nilai',
    'catatan_perkembangan',
  ],
  'Wali Kelas': [
    'dashboard',
    'peserta_didik',
    'rekap_nilai',
    'kehadiran',
    'catatan_perkembangan',
    'e_rapor',
    'leger_nilai',
    'cetak_rapor',
  ],
  'Peserta Didik': ['dashboard', 'e_rapor', 'cetak_rapor'],
};

export function canAccessMenu(role: UserRole | undefined, menu: NavMenuKey): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(menu) ?? false;
}

export const ALL_ROLES: UserRole[] = [
  'Super Administrator',
  'Administrator',
  'Kepala Satuan Pendidikan',
  'Tutor/Pendidik',
  'Wali Kelas',
  'Peserta Didik',
];
