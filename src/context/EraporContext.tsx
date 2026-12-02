import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  ConfirmActionState,
  DatabaseState,
  DriveFolders,
  GradingFormulaConfig,
  IdentitasLembaga,
  NavMenuKey,
  RaporPrintConfig,
  SheetName,
  TahunPelajaran,
  UserAccount,
} from '../types/erapor';
import {
  getAccessToken,
  googleSignIn,
  initGoogleAuth,
  logoutGoogle,
} from '../services/googleAuth';
import {
  setupDriveFolders,
  uploadBlobToDrive,
} from '../services/googleDrive';
import {
  appendSheetRow,
  deleteSheetRowById,
  findDatabaseSpreadsheet,
  readAllDatabase,
  replaceIdentitasLembagaRow,
  restoreFullDatabaseFromSnapshot,
  setupDatabaseSpreadsheet,
  upsertSheetRowById,
  upsertSheetRowsBatch,
} from '../services/googleSheets';
import { generateId, hashPassword, verifyPassword } from '../utils/crypto';
import { canAccessMenu } from '../config/rbac';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

interface EraporSession {
  user: Omit<UserAccount, 'password_hash'>;
  expiresAt: number;
}

const EMPTY_DB: DatabaseState = {
  users: [],
  identitasLembaga: [],
  pesertaDidik: [],
  tutor: [],
  rombel: [],
  tahunPelajaran: [],
  mataPelajaran: [],
  kurikulum: [],
  penugasanTutor: [],
  penilaian: [],
  rekapNilai: [],
  kehadiran: [],
  catatanWali: [],
  kokurikuler: [],
  nilaiKokurikuler: [],
  rapor: [],
  pengaturan: [],
  logAktivitas: [],
};

const DEFAULT_FORMULA: GradingFormulaConfig = {
  mapel_id: 'DEFAULT',
  metode: 'weighted',
  bobot_formatif: 30,
  bobot_sumatif: 40,
  bobot_praktik: 15,
  bobot_penugasan: 15,
  kktp_minimum: 70,
};

const DEFAULT_PRINT_CONFIG: RaporPrintConfig = {
  tempat_terbit: 'Gianyar',
  tanggal_terbit: new Date().toISOString().split('T')[0],
  tampilkan_foto_siswa: true,
  judul_rapor: 'RAPOR PESERTA DIDIK PENDIDIKAN KESETARAAN PAKET A',
  catatan_kaki: 'Dokumen resmi hasil belajar Kurikulum Merdeka Tahun 2026 — UPTD SPNF SKB Kab. Gianyar.',
};

interface EraporContextValue {
  firebaseUser: FirebaseUser | null;
  googleTokenReady: boolean;
  isConnectingGoogle: boolean;
  isBootstrapping: boolean;
  isLoadingDb: boolean;
  isSyncing: boolean;
  spreadsheetId: string | null;
  driveFolders: DriveFolders | null;
  needsSetup: boolean;
  needsInitialAdmin: boolean;
  db: DatabaseState;
  session: EraporSession | null;
  activeMenu: NavMenuKey;
  setActiveMenu: (menu: NavMenuKey) => void;
  activeTahun: TahunPelajaran | null;
  identitas: IdentitasLembaga;
  gradingFormulas: GradingFormulaConfig[];
  getFormulaForMapel: (mapelId: string) => GradingFormulaConfig;
  printConfig: RaporPrintConfig;
  toasts: ToastMessage[];
  notify: (type: ToastMessage['type'], title: string, detail?: string) => void;
  dismissToast: (id: string) => void;
  confirmState: ConfirmActionState | null;
  requestConfirm: (state: ConfirmActionState) => void;
  closeConfirm: () => void;
  connectGoogleWorkspace: () => Promise<void>;
  initializeWorkspaceSystem: () => Promise<void>;
  createInitialSuperAdmin: (params: {
    nama: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<void>;
  loginWithCredentials: (username: string, password: string) => Promise<void>;
  logoutAll: () => Promise<void>;
  logoutEraporAccountOnly: () => void;
  refreshDatabase: () => Promise<void>;
  saveRow: (sheet: SheetName, idColumn: string, record: Record<string, unknown>, logText?: string) => Promise<void>;
  saveBatchRows: (sheet: SheetName, idColumn: string, records: Array<Record<string, unknown>>, logText?: string) => Promise<void>;
  removeRow: (sheet: SheetName, idColumn: string, idValue: string, logText?: string) => Promise<void>;
  saveIdentitas: (record: IdentitasLembaga) => Promise<void>;
  saveSetting: (namaSetting: string, nilaiSetting: string, logText?: string) => Promise<void>;
  uploadDriveAsset: (
    folderKey: keyof Omit<DriveFolders, 'rootId'>,
    blob: Blob,
    fileName: string,
    mimeType: string
  ) => Promise<string>;
  restoreSnapshot: (snapshot: DatabaseState) => Promise<void>;
}

const EraporContext = createContext<EraporContextValue | null>(null);

export const EraporProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [googleTokenReady, setGoogleTokenReady] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(null);
  const [driveFolders, setDriveFolders] = useState<DriveFolders | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [db, setDb] = useState<DatabaseState>(EMPTY_DB);
  const [session, setSession] = useState<EraporSession | null>(null);
  const [activeMenu, setActiveMenuState] = useState<NavMenuKey>('dashboard');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmActionState | null>(null);

  const sessionTimerRef = useRef<number | null>(null);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = generateId('TST');
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((state: ConfirmActionState) => {
    setConfirmState(state);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user) => {
        setFirebaseUser(user);
        setGoogleTokenReady(true);
      },
      () => {
        setGoogleTokenReady(false);
        setSession(null);
      }
    );
    return () => unsub();
  }, []);

  // Session expiration guard (8 hours)
  useEffect(() => {
    if (sessionTimerRef.current) {
      window.clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
    if (session) {
      const remaining = session.expiresAt - Date.now();
      if (remaining <= 0) {
        setSession(null);
        notify('info', 'Sesi berakhir', 'Silakan masuk kembali demi keamanan akses.');
      } else {
        sessionTimerRef.current = window.setTimeout(() => {
          setSession(null);
          notify('info', 'Sesi berakhir', 'Masa berlaku sesi 8 jam telah selesai.');
        }, remaining);
      }
    }
    return () => {
      if (sessionTimerRef.current) window.clearTimeout(sessionTimerRef.current);
    };
  }, [session, notify]);

  const setActiveMenu = useCallback(
    (menu: NavMenuKey) => {
      if (session && !canAccessMenu(session.user.role, menu)) {
        notify('error', 'Akses ditolak', 'Peran Anda tidak memiliki izin untuk membuka menu ini.');
        return;
      }
      setActiveMenuState(menu);
    },
    [session, notify]
  );

  const stripHash = (u: UserAccount): Omit<UserAccount, 'password_hash'> => {
    const { password_hash: _removed, ...safe } = u;
    return safe;
  };

  const loadWorkspaceAndDatabase = useCallback(
    async (token: string, userEmail?: string | null) => {
      setIsLoadingDb(true);
      try {
        const existingSheetId = await findDatabaseSpreadsheet(token);
        if (!existingSheetId) {
          setNeedsSetup(true);
          setSpreadsheetId(null);
          setDb(EMPTY_DB);
          return;
        }
        const folders = await setupDriveFolders(token);
        setDriveFolders(folders);
        const verifiedSheetId = await setupDatabaseSpreadsheet(token, folders.rootId, existingSheetId);
        setSpreadsheetId(verifiedSheetId);
        setNeedsSetup(false);

        const loaded = await readAllDatabase(token, verifiedSheetId);
        setDb(loaded);

        if (userEmail && loaded.users.length > 0) {
          const matched = loaded.users.find(
            (u) => u.email.toLowerCase() === userEmail.toLowerCase() && u.status === 'Aktif'
          );
          if (matched) {
            setSession({
              user: stripHash(matched),
              expiresAt: Date.now() + 8 * 60 * 60 * 1000,
            });
            setActiveMenuState('dashboard');
          }
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Terjadi kesalahan koneksi Workspace.';
        notify('error', 'Gagal memuat database Google Sheets', message);
      } finally {
        setIsLoadingDb(false);
      }
    },
    [notify]
  );

  const connectGoogleWorkspace = useCallback(async () => {
    setIsConnectingGoogle(true);
    try {
      const { user, accessToken } = await googleSignIn();
      setFirebaseUser(user);
      setGoogleTokenReady(true);
      await loadWorkspaceAndDatabase(accessToken, user.email);
      notify('success', 'Terhubung ke Google Workspace', `Akun ${user.email || user.displayName} aktif.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login Google dibatalkan atau gagal.';
      notify('error', 'Gagal masuk dengan Google', msg);
    } finally {
      setIsConnectingGoogle(false);
    }
  }, [loadWorkspaceAndDatabase, notify]);

  const initializeWorkspaceSystem = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      notify('error', 'Sesi Google tidak tersedia', 'Silakan login dengan Google terlebih dahulu.');
      return;
    }
    setIsBootstrapping(true);
    try {
      const folders = await setupDriveFolders(token);
      setDriveFolders(folders);
      const sheetId = await setupDatabaseSpreadsheet(token, folders.rootId);
      setSpreadsheetId(sheetId);

      // Upload official Kab. Gianyar logo from local asset into 01_LOGO_LEMBAGA on initial setup
      let logoDriveId = '';
      try {
        const logoRes = await fetch('/assets/aistudio/image_cca7e989.png');
        if (logoRes.ok) {
          const logoBlob = await logoRes.blob();
          const uploaded = await uploadBlobToDrive(
            token,
            folders.logoLembagaId,
            logoBlob,
            'logo_skb_gianyar.png',
            'image/png'
          );
          logoDriveId = uploaded.id;
        }
      } catch {
        // Fallback safely if asset fetch fails; user can upload logo anytime in Data Master
      }

      const loaded = await readAllDatabase(token, sheetId);

      if (loaded.identitasLembaga.length === 0) {
        const defaultIdentitas: IdentitasLembaga = {
          nama_lembaga: 'UPTD SPNF SKB Kab. Gianyar',
          npsn: '',
          alamat: '',
          desa: '',
          kecamatan: 'Gianyar',
          kabupaten: 'Gianyar',
          provinsi: 'Bali',
          kode_pos: '',
          telepon: '',
          email: firebaseUser?.email || '',
          website: '',
          logo_id: logoDriveId,
          kepala_nama: '',
          kepala_nip: '',
          ttd_kepala_id: '',
        };
        await replaceIdentitasLembagaRow(
          token,
          sheetId,
          defaultIdentitas as unknown as Record<string, unknown>
        );
      }

      if (loaded.tahunPelajaran.length === 0) {
        const initialTahun: TahunPelajaran = {
          tahun_id: generateId('TP'),
          tahun_pelajaran: '2026/2027',
          semester: 'Ganjil',
          status_aktif: 'Aktif',
        };
        await appendSheetRow(
          token,
          sheetId,
          'TAHUN_PELAJARAN',
          initialTahun as unknown as Record<string, unknown>
        );
      }

      if (loaded.pengaturan.length === 0) {
        await appendSheetRow(token, sheetId, 'PENGATURAN', {
          setting_id: 'SET-FORMULA-DEFAULT',
          nama_setting: 'FORMULA_NILAI',
          nilai_setting: JSON.stringify([DEFAULT_FORMULA]),
        });
        await appendSheetRow(token, sheetId, 'PENGATURAN', {
          setting_id: 'SET-PRINT-CONFIG',
          nama_setting: 'RAPOR_PRINT_CONFIG',
          nilai_setting: JSON.stringify(DEFAULT_PRINT_CONFIG),
        });
      }

      const refreshed = await readAllDatabase(token, sheetId);
      setDb(refreshed);
      setNeedsSetup(false);
      notify(
        'success',
        'Database & Folder Drive Siap',
        '18 sheet Google Sheets dan 7 folder E-RAPOR SKB GIANYAR berhasil dibuat.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal melakukan setup otomatis.';
      notify('error', 'Setup gagal', msg);
    } finally {
      setIsBootstrapping(false);
    }
  }, [firebaseUser, notify]);

  const refreshDatabase = useCallback(async () => {
    const token = getAccessToken();
    if (!token || !spreadsheetId) return;
    setIsLoadingDb(true);
    try {
      const loaded = await readAllDatabase(token, spreadsheetId);
      setDb(loaded);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan data.';
      notify('error', 'Sinkronisasi gagal', msg);
    } finally {
      setIsLoadingDb(false);
    }
  }, [spreadsheetId, notify]);

  const writeActivityLog = useCallback(
    async (token: string, sheetId: string, userId: string, aktivitas: string, keterangan: string) => {
      try {
        await appendSheetRow(token, sheetId, 'LOG_AKTIVITAS', {
          log_id: generateId('LOG'),
          user_id: userId,
          aktivitas,
          waktu: new Date().toISOString(),
          keterangan,
        });
      } catch {
        // Non-blocking audit log error
      }
    },
    []
  );

  const createInitialSuperAdmin = useCallback(
    async (params: { nama: string; username: string; email: string; password: string }) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) {
        throw new Error('Database belum siap.');
      }
      if (db.users.length > 0) {
        throw new Error('Akun administrator awal sudah pernah dibuat.');
      }
      setIsSyncing(true);
      try {
        const hash = await hashPassword(params.password);
        const newUser: UserAccount = {
          user_id: generateId('USR'),
          username: params.username.trim(),
          password_hash: hash,
          role: 'Super Administrator',
          nama: params.nama.trim(),
          email: params.email.trim(),
          status: 'Aktif',
          foto_id: '',
          linked_entity_id: '',
        };
        await appendSheetRow(token, spreadsheetId, 'USERS', newUser as unknown as Record<string, unknown>);
        await writeActivityLog(
          token,
          spreadsheetId,
          newUser.user_id,
          'Aktivasi Super Administrator',
          `Akun awal ${newUser.username} dibuat.`
        );
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
        setSession({
          user: stripHash(newUser),
          expiresAt: Date.now() + 8 * 60 * 60 * 1000,
        });
        setActiveMenuState('dashboard');
        notify('success', 'Akun Super Administrator aktif', `Selamat datang, ${newUser.nama}.`);
      } finally {
        setIsSyncing(false);
      }
    },
    [db.users.length, spreadsheetId, notify, writeActivityLog]
  );

  const loginWithCredentials = useCallback(
    async (username: string, password: string) => {
      const cleanUser = username.trim().toLowerCase();
      const target = db.users.find(
        (u) => u.username.toLowerCase() === cleanUser || u.email.toLowerCase() === cleanUser
      );
      if (!target) {
        throw new Error('Username atau email tidak terdaftar.');
      }
      if (target.status !== 'Aktif') {
        throw new Error('Akun ini sedang dinonaktifkan oleh Administrator.');
      }
      const ok = await verifyPassword(password, target.password_hash);
      if (!ok) {
        throw new Error('Kata sandi tidak sesuai.');
      }
      setSession({
        user: stripHash(target),
        expiresAt: Date.now() + 8 * 60 * 60 * 1000,
      });
      setActiveMenuState('dashboard');
      const token = getAccessToken();
      if (token && spreadsheetId) {
        void writeActivityLog(
          token,
          spreadsheetId,
          target.user_id,
          'Login Pengguna',
          `Masuk sebagai ${target.role}`
        );
      }
      notify('success', 'Berhasil masuk', `${target.nama} (${target.role})`);
    },
    [db.users, spreadsheetId, notify, writeActivityLog]
  );

  const logoutEraporAccountOnly = useCallback(() => {
    setSession(null);
    setActiveMenuState('dashboard');
  }, []);

  const logoutAll = useCallback(async () => {
    await logoutGoogle();
    setSession(null);
    setFirebaseUser(null);
    setGoogleTokenReady(false);
    setSpreadsheetId(null);
    setDriveFolders(null);
    setDb(EMPTY_DB);
    setNeedsSetup(false);
    setActiveMenuState('dashboard');
    notify('info', 'Keluar dari sistem', 'Sesi Google Workspace dan E-Rapor telah ditutup.');
  }, [notify]);

  const saveRow = useCallback(
    async (
      sheet: SheetName,
      idColumn: string,
      record: Record<string, unknown>,
      logText?: string
    ) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) throw new Error('Koneksi Google Sheets tidak aktif.');
      if (!session) throw new Error('Anda harus login terlebih dahulu.');
      setIsSyncing(true);
      try {
        await upsertSheetRowById(
          token,
          spreadsheetId,
          sheet,
          idColumn,
          String(record[idColumn]),
          record
        );
        if (logText) {
          await writeActivityLog(token, spreadsheetId, session.user.user_id, sheet, logText);
        }
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
      } finally {
        setIsSyncing(false);
      }
    },
    [spreadsheetId, session, writeActivityLog]
  );

  const saveBatchRows = useCallback(
    async (
      sheet: SheetName,
      idColumn: string,
      records: Array<Record<string, unknown>>,
      logText?: string
    ) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) throw new Error('Koneksi Google Sheets tidak aktif.');
      if (!session) throw new Error('Anda harus login terlebih dahulu.');
      setIsSyncing(true);
      try {
        await upsertSheetRowsBatch(token, spreadsheetId, sheet, idColumn, records);
        if (logText) {
          await writeActivityLog(token, spreadsheetId, session.user.user_id, sheet, logText);
        }
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
      } finally {
        setIsSyncing(false);
      }
    },
    [spreadsheetId, session, writeActivityLog]
  );

  const removeRow = useCallback(
    async (sheet: SheetName, idColumn: string, idValue: string, logText?: string) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) throw new Error('Koneksi Google Sheets tidak aktif.');
      if (!session) throw new Error('Anda harus login terlebih dahulu.');
      setIsSyncing(true);
      try {
        await deleteSheetRowById(token, spreadsheetId, sheet, idColumn, idValue);
        if (logText) {
          await writeActivityLog(token, spreadsheetId, session.user.user_id, `Hapus ${sheet}`, logText);
        }
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
      } finally {
        setIsSyncing(false);
      }
    },
    [spreadsheetId, session, writeActivityLog]
  );

  const saveIdentitas = useCallback(
    async (record: IdentitasLembaga) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) throw new Error('Koneksi Google Sheets tidak aktif.');
      if (!session) throw new Error('Anda harus login terlebih dahulu.');
      setIsSyncing(true);
      try {
        await replaceIdentitasLembagaRow(
          token,
          spreadsheetId,
          record as unknown as Record<string, unknown>
        );
        await writeActivityLog(
          token,
          spreadsheetId,
          session.user.user_id,
          'IDENTITAS_LEMBAGA',
          `Memperbarui identitas ${record.nama_lembaga}`
        );
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
      } finally {
        setIsSyncing(false);
      }
    },
    [spreadsheetId, session, writeActivityLog]
  );

  const saveSetting = useCallback(
    async (namaSetting: string, nilaiSetting: string, logText?: string) => {
      const existing = db.pengaturan.find((p) => p.nama_setting === namaSetting);
      const setting_id = existing?.setting_id || generateId('SET');
      await saveRow(
        'PENGATURAN',
        'setting_id',
        { setting_id, nama_setting: namaSetting, nilai_setting: nilaiSetting },
        logText || `Pengaturan ${namaSetting} diperbarui`
      );
    },
    [db.pengaturan, saveRow]
  );

  const uploadDriveAsset = useCallback(
    async (
      folderKey: keyof Omit<DriveFolders, 'rootId'>,
      blob: Blob,
      fileName: string,
      mimeType: string
    ): Promise<string> => {
      const token = getAccessToken();
      if (!token || !driveFolders) {
        throw new Error('Folder Google Drive belum siap.');
      }
      const folderId = driveFolders[folderKey];
      const uploaded = await uploadBlobToDrive(token, folderId, blob, fileName, mimeType);
      return uploaded.id;
    },
    [driveFolders]
  );

  const restoreSnapshot = useCallback(
    async (snapshot: DatabaseState) => {
      const token = getAccessToken();
      if (!token || !spreadsheetId) throw new Error('Spreadsheet tidak ditemukan.');
      if (!session || session.user.role !== 'Super Administrator') {
        throw new Error('Hanya Super Administrator yang dapat memulihkan cadangan.');
      }
      setIsSyncing(true);
      try {
        await restoreFullDatabaseFromSnapshot(token, spreadsheetId, snapshot);
        await writeActivityLog(
          token,
          spreadsheetId,
          session.user.user_id,
          'Pemulihan Database',
          'Memulihkan seluruh data dari berkas cadangan JSON.'
        );
        const refreshed = await readAllDatabase(token, spreadsheetId);
        setDb(refreshed);
      } finally {
        setIsSyncing(false);
      }
    },
    [spreadsheetId, session, writeActivityLog]
  );

  const activeTahun = useMemo(() => {
    return (
      db.tahunPelajaran.find((t) => t.status_aktif === 'Aktif') ||
      db.tahunPelajaran[0] ||
      null
    );
  }, [db.tahunPelajaran]);

  const identitas: IdentitasLembaga = useMemo(() => {
    return (
      db.identitasLembaga[0] || {
        nama_lembaga: 'UPTD SPNF SKB Kab. Gianyar',
        npsn: '',
        alamat: '',
        desa: '',
        kecamatan: 'Gianyar',
        kabupaten: 'Gianyar',
        provinsi: 'Bali',
        kode_pos: '',
        telepon: '',
        email: '',
        website: '',
        logo_id: '',
        kepala_nama: '',
        kepala_nip: '',
        ttd_kepala_id: '',
      }
    );
  }, [db.identitasLembaga]);

  const gradingFormulas: GradingFormulaConfig[] = useMemo(() => {
    const row = db.pengaturan.find((p) => p.nama_setting === 'FORMULA_NILAI');
    if (!row?.nilai_setting) return [DEFAULT_FORMULA];
    try {
      const parsed = JSON.parse(row.nilai_setting);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_FORMULA];
    } catch {
      return [DEFAULT_FORMULA];
    }
  }, [db.pengaturan]);

  const getFormulaForMapel = useCallback(
    (mapelId: string): GradingFormulaConfig => {
      return (
        gradingFormulas.find((f) => f.mapel_id === mapelId) ||
        gradingFormulas.find((f) => f.mapel_id === 'DEFAULT') ||
        DEFAULT_FORMULA
      );
    },
    [gradingFormulas]
  );

  const printConfig: RaporPrintConfig = useMemo(() => {
    const row = db.pengaturan.find((p) => p.nama_setting === 'RAPOR_PRINT_CONFIG');
    if (!row?.nilai_setting) return DEFAULT_PRINT_CONFIG;
    try {
      return { ...DEFAULT_PRINT_CONFIG, ...JSON.parse(row.nilai_setting) };
    } catch {
      return DEFAULT_PRINT_CONFIG;
    }
  }, [db.pengaturan]);

  const needsInitialAdmin = Boolean(spreadsheetId && !needsSetup && db.users.length === 0);

  return (
    <EraporContext.Provider
      value={{
        firebaseUser,
        googleTokenReady,
        isConnectingGoogle,
        isBootstrapping,
        isLoadingDb,
        isSyncing,
        spreadsheetId,
        driveFolders,
        needsSetup,
        needsInitialAdmin,
        db,
        session,
        activeMenu,
        setActiveMenu,
        activeTahun,
        identitas,
        gradingFormulas,
        getFormulaForMapel,
        printConfig,
        toasts,
        notify,
        dismissToast,
        confirmState,
        requestConfirm,
        closeConfirm,
        connectGoogleWorkspace,
        initializeWorkspaceSystem,
        createInitialSuperAdmin,
        loginWithCredentials,
        logoutAll,
        logoutEraporAccountOnly,
        refreshDatabase,
        saveRow,
        saveBatchRows,
        removeRow,
        saveIdentitas,
        saveSetting,
        uploadDriveAsset,
        restoreSnapshot,
      }}
    >
      {children}
    </EraporContext.Provider>
  );
};

export function useErapor(): EraporContextValue {
  const ctx = useContext(EraporContext);
  if (!ctx) throw new Error('useErapor must be used inside EraporProvider');
  return ctx;
}
