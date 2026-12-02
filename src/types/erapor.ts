export type UserRole =
  | 'Super Administrator'
  | 'Administrator'
  | 'Kepala Satuan Pendidikan'
  | 'Tutor/Pendidik'
  | 'Wali Kelas'
  | 'Peserta Didik';

export type NavMenuKey =
  | 'dashboard'
  | 'data_master'
  | 'peserta_didik'
  | 'tutor'
  | 'rombel'
  | 'kurikulum'
  | 'mata_pelajaran'
  | 'input_nilai'
  | 'rekap_nilai'
  | 'kehadiran'
  | 'catatan_perkembangan'
  | 'e_rapor'
  | 'leger_nilai'
  | 'cetak_rapor'
  | 'laporan'
  | 'pengaturan'
  | 'manajemen_pengguna';

export interface UserAccount {
  user_id: string;
  username: string;
  password_hash: string;
  role: UserRole;
  nama: string;
  email: string;
  status: 'Aktif' | 'Nonaktif';
  foto_id: string;
  linked_entity_id?: string; // tutor_id or peserta_id
}

export interface IdentitasLembaga {
  nama_lembaga: string;
  npsn: string;
  alamat: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kode_pos: string;
  telepon: string;
  email: string;
  website: string;
  logo_id: string;
  kepala_nama?: string;
  kepala_nip?: string;
  ttd_kepala_id?: string;
}

export interface PesertaDidik {
  peserta_id: string;
  nis: string;
  nisn: string;
  nama_lengkap: string;
  jenis_kelamin: 'L' | 'P';
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string;
  alamat: string;
  nama_ayah: string;
  nama_ibu: string;
  pekerjaan_orang_tua: string;
  nomor_telepon: string;
  rombel_id: string;
  fase: string;
  status: 'Aktif' | 'Lulus' | 'Mutasi' | 'Nonaktif';
  foto_id: string;
}

export interface Tutor {
  tutor_id: string;
  nuptk: string;
  nama_tutor: string;
  jenis_kelamin: 'L' | 'P';
  pendidikan: string;
  email: string;
  nomor_hp: string;
  jabatan: string;
  foto_id: string;
  ttd_id?: string;
}

export interface Rombel {
  rombel_id: string;
  nama_rombel: string;
  fase: string;
  tingkat: string;
  tahun_pelajaran: string;
  semester: string;
  wali_kelas_id: string;
}

export interface TahunPelajaran {
  tahun_id: string;
  tahun_pelajaran: string;
  semester: 'Ganjil' | 'Genap';
  status_aktif: 'Aktif' | 'Tidak Aktif';
}

export interface MataPelajaran {
  mapel_id: string;
  nama_mapel: string;
  kelompok_mapel: string;
  fase: string;
  urutan: string;
  status: 'Aktif' | 'Nonaktif';
}

export interface KurikulumItem {
  kurikulum_id: string;
  mapel_id: string;
  fase: string;
  elemen: string;
  capaian_pembelajaran: string;
  tujuan_pembelajaran: string;
  indikator: string;
  tahun_berlaku: string;
}

export interface PenugasanTutor {
  penugasan_id: string;
  tutor_id: string;
  mapel_id: string;
  rombel_id: string;
  tahun_pelajaran: string;
}

export type JenisAsesmen =
  | 'Formatif'
  | 'Sumatif'
  | 'Penilaian Praktik'
  | 'Penugasan'
  | 'Projek/Kokurikuler';

export interface Penilaian {
  penilaian_id: string;
  peserta_id: string;
  mapel_id: string;
  rombel_id: string;
  tutor_id: string;
  tujuan_pembelajaran_id: string;
  jenis_asesmen: JenisAsesmen;
  tanggal: string;
  nilai: string;
  deskripsi: string;
  semester: string;
  tahun_pelajaran: string;
}

export interface RekapNilai {
  rekap_id: string;
  peserta_id: string;
  mapel_id: string;
  rombel_id: string;
  nilai_akhir: string;
  deskripsi_capaian: string;
  semester: string;
  tahun_pelajaran: string;
}

export interface Kehadiran {
  kehadiran_id: string;
  peserta_id: string;
  rombel_id: string;
  semester: string;
  tahun_pelajaran: string;
  sakit: string;
  izin: string;
  tanpa_keterangan: string;
}

export interface CatatanWali {
  catatan_id: string;
  peserta_id: string;
  wali_kelas_id: string;
  catatan: string;
  semester: string;
  tahun_pelajaran: string;
}

export interface Kokurikuler {
  kegiatan_id: string;
  nama_kegiatan: string;
  deskripsi: string;
  rombel_id: string;
  semester: string;
  tahun_pelajaran: string;
}

export interface NilaiKokurikuler {
  id: string;
  kegiatan_id: string;
  peserta_id: string;
  capaian: string;
  deskripsi: string;
}

export interface RaporRecord {
  rapor_id: string;
  peserta_id: string;
  rombel_id: string;
  semester: string;
  tahun_pelajaran: string;
  status_validasi: 'Draft' | 'Diperiksa Wali' | 'Disahkan Kepala';
  tanggal_cetak: string;
  file_pdf_id: string;
}

export interface Pengaturan {
  setting_id: string;
  nama_setting: string;
  nilai_setting: string;
}

export interface LogAktivitas {
  log_id: string;
  user_id: string;
  aktivitas: string;
  waktu: string;
  keterangan: string;
}

export interface GradingFormulaConfig {
  mapel_id: string; // 'DEFAULT' or specific mapel_id
  metode: 'weighted' | 'average' | 'sumatif_dominant';
  bobot_formatif: number;
  bobot_sumatif: number;
  bobot_praktik: number;
  bobot_penugasan: number;
  kktp_minimum: number;
}

export interface RaporPrintConfig {
  tempat_terbit: string;
  tanggal_terbit: string;
  tampilkan_foto_siswa: boolean;
  judul_rapor: string;
  catatan_kaki: string;
}

export interface DriveFolders {
  rootId: string;
  logoLembagaId: string;
  fotoPesertaDidikId: string;
  fotoTutorId: string;
  tandaTanganId: string;
  dokumenPesertaDidikId: string;
  raporPdfId: string;
  backupId: string;
}

export interface DatabaseState {
  users: UserAccount[];
  identitasLembaga: IdentitasLembaga[];
  pesertaDidik: PesertaDidik[];
  tutor: Tutor[];
  rombel: Rombel[];
  tahunPelajaran: TahunPelajaran[];
  mataPelajaran: MataPelajaran[];
  kurikulum: KurikulumItem[];
  penugasanTutor: PenugasanTutor[];
  penilaian: Penilaian[];
  rekapNilai: RekapNilai[];
  kehadiran: Kehadiran[];
  catatanWali: CatatanWali[];
  kokurikuler: Kokurikuler[];
  nilaiKokurikuler: NilaiKokurikuler[];
  rapor: RaporRecord[];
  pengaturan: Pengaturan[];
  logAktivitas: LogAktivitas[];
}

export type SheetName =
  | 'USERS'
  | 'IDENTITAS_LEMBAGA'
  | 'PESERTA_DIDIK'
  | 'TUTOR'
  | 'ROMBEL'
  | 'TAHUN_PELAJARAN'
  | 'MATA_PELAJARAN'
  | 'KURIKULUM'
  | 'PENUGASAN_TUTOR'
  | 'PENILAIAN'
  | 'REKAP_NILAI'
  | 'KEHADIRAN'
  | 'CATATAN_WALI'
  | 'KOKURIKULER'
  | 'NILAI_KOKURIKULER'
  | 'RAPOR'
  | 'PENGATURAN'
  | 'LOG_AKTIVITAS';

export interface ConfirmActionState {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}
