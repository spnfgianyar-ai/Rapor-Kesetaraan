import React, { useEffect, useState } from 'react';
import {
  DatabaseBackup,
  Download,
  Edit3,
  ExternalLink,
  HardDriveUpload,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { ALL_ROLES } from '../../config/rbac';
import { useErapor } from '../../context/EraporContext';
import {
  downloadDriveTextFile,
  DriveFileSummary,
  listDriveFilesInFolder,
} from '../../services/googleDrive';
import { getAccessToken } from '../../services/googleAuth';
import {
  DatabaseState,
  GradingFormulaConfig,
  RaporPrintConfig,
  UserAccount,
  UserRole,
} from '../../types/erapor';
import { generateId, hashPassword, validateUploadFile } from '../../utils/crypto';
import { DriveImage, EmptyState } from '../common/UIPrimitives';

export const PengaturanView: React.FC = () => {
  const {
    db,
    spreadsheetId,
    driveFolders,
    gradingFormulas,
    printConfig,
    saveSetting,
    uploadDriveAsset,
    restoreSnapshot,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const [selectedFormulaTarget, setSelectedFormulaTarget] = useState('DEFAULT');
  const [formulaDraft, setFormulaDraft] = useState<GradingFormulaConfig>(
    gradingFormulas.find((f) => f.mapel_id === 'DEFAULT') || {
      mapel_id: 'DEFAULT',
      metode: 'weighted',
      bobot_formatif: 30,
      bobot_sumatif: 40,
      bobot_praktik: 15,
      bobot_penugasan: 15,
      kktp_minimum: 70,
    }
  );

  const [printDraft, setPrintDraft] = useState<RaporPrintConfig>(printConfig);
  const [backups, setBackups] = useState<DriveFileSummary[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);

  useEffect(() => {
    const existing = gradingFormulas.find((f) => f.mapel_id === selectedFormulaTarget);
    if (existing) {
      setFormulaDraft(existing);
    } else {
      setFormulaDraft({
        mapel_id: selectedFormulaTarget,
        metode: 'weighted',
        bobot_formatif: 30,
        bobot_sumatif: 40,
        bobot_praktik: 15,
        bobot_penugasan: 15,
        kktp_minimum: 70,
      });
    }
  }, [selectedFormulaTarget, gradingFormulas]);

  useEffect(() => {
    setPrintDraft(printConfig);
  }, [printConfig]);

  const loadDriveBackups = async () => {
    const token = getAccessToken();
    if (!token || !driveFolders) return;
    setLoadingBackups(true);
    try {
      const files = await listDriveFilesInFolder(token, driveFolders.backupId);
      setBackups(files);
    } catch {
      // Ignore quietly on initial render
    } finally {
      setLoadingBackups(false);
    }
  };

  useEffect(() => {
    void loadDriveBackups();
  }, [driveFolders]);

  const handleSaveFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextList = [
      ...gradingFormulas.filter((f) => f.mapel_id !== formulaDraft.mapel_id),
      formulaDraft,
    ];
    await saveSetting(
      'FORMULA_NILAI',
      JSON.stringify(nextList),
      `Memperbarui formula penilaian (${formulaDraft.mapel_id})`
    );
    notify('success', 'Formula & bobot penilaian disimpan');
  };

  const handleSavePrintConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveSetting(
      'RAPOR_PRINT_CONFIG',
      JSON.stringify(printDraft),
      'Memperbarui pengaturan cetak rapor PDF'
    );
    notify('success', 'Konfigurasi format rapor PDF tersimpan');
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    try {
      const jsonStr = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          spreadsheetId,
          data: db,
        },
        null,
        2
      );
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const fileName = `Backup_E_Rapor_SKB_Gianyar_${new Date()
        .toISOString()
        .replace(/[:.]/g, '-')}.json`;
      await uploadDriveAsset('backupId', blob, fileName, 'application/json');
      await loadDriveBackups();
      notify('success', 'Cadangan tersimpan di Google Drive', 'Berada di folder 07_BACKUP.');
    } catch (err: unknown) {
      notify('error', 'Gagal membuat cadangan', err instanceof Error ? err.message : undefined);
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDownloadLocalBackup = () => {
    const jsonStr = JSON.stringify(
      { exportedAt: new Date().toISOString(), spreadsheetId, data: db },
      null,
      2
    );
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_E_Rapor_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFromDrive = async (file: DriveFileSummary) => {
    const token = getAccessToken();
    if (!token) return;
    requestConfirm({
      title: 'Pulihkan Seluruh Database dari Cadangan?',
      message: `Seluruh data pada Google Sheets saat ini akan digantikan dengan snapshot "${file.name}". Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Pulihkan Database',
      danger: true,
      onConfirm: async () => {
        const raw = await downloadDriveTextFile(token, file.id);
        const parsed = JSON.parse(raw);
        const snapshot: DatabaseState = parsed.data || parsed;
        await restoreSnapshot(snapshot);
        notify('success', 'Database berhasil dipulihkan dari Google Drive');
      },
    });
  };

  const handleRestoreFromLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateUploadFile(file, 'json');
    if (!check.valid) {
      notify('error', 'Berkas tidak valid', check.error);
      return;
    }
    const text = await file.text();
    const parsed = JSON.parse(text);
    const snapshot: DatabaseState = parsed.data || parsed;
    requestConfirm({
      title: 'Pulihkan Database dari Berkas Lokal?',
      message: `Timpa seluruh data Google Sheets dengan isi berkas "${file.name}"?`,
      confirmLabel: 'Pulihkan Sekarang',
      danger: true,
      onConfirm: async () => {
        await restoreSnapshot(snapshot);
        notify('success', 'Database berhasil dipulihkan');
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Formula Penilaian per Mapel */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">
            Konfigurasi Bobot & Pengolahan Nilai Akhir
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur metode pengolahan nilai dan bobot asesmen secara umum atau khusus per mata
            pelajaran.
          </p>
        </div>

        <form onSubmit={handleSaveFormula} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Target Konfigurasi
              </label>
              <select
                value={selectedFormulaTarget}
                onChange={(e) => setSelectedFormulaTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="DEFAULT">Bawaan Umum (Semua Mapel)</option>
                {db.mataPelajaran.map((m) => (
                  <option key={m.mapel_id} value={m.mapel_id}>
                    Khusus: {m.nama_mapel}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Metode Pengolahan Nilai
              </label>
              <select
                value={formulaDraft.metode}
                onChange={(e) =>
                  setFormulaDraft({
                    ...formulaDraft,
                    metode: e.target.value as GradingFormulaConfig['metode'],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="weighted">Pembobotan Jenis Asesmen (%)</option>
                <option value="average">Rata-Rata Langsung Seluruh Asesmen</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bobot Formatif (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={formulaDraft.metode === 'average'}
                value={formulaDraft.bobot_formatif}
                onChange={(e) =>
                  setFormulaDraft({ ...formulaDraft, bobot_formatif: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bobot Sumatif (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={formulaDraft.metode === 'average'}
                value={formulaDraft.bobot_sumatif}
                onChange={(e) =>
                  setFormulaDraft({ ...formulaDraft, bobot_sumatif: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Bobot Praktik (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={formulaDraft.metode === 'average'}
                value={formulaDraft.bobot_praktik}
                onChange={(e) =>
                  setFormulaDraft({ ...formulaDraft, bobot_praktik: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tugas / Projek (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={formulaDraft.metode === 'average'}
                value={formulaDraft.bobot_penugasan}
                onChange={(e) =>
                  setFormulaDraft({ ...formulaDraft, bobot_penugasan: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">KKTP Minimum</label>
              <input
                type="number"
                min={0}
                max={100}
                value={formulaDraft.kktp_minimum}
                onChange={(e) =>
                  setFormulaDraft({ ...formulaDraft, kktp_minimum: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSyncing}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Simpan Formula Penilaian
            </button>
          </div>
        </form>
      </section>

      {/* Format Rapor PDF */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Pengaturan Cetakan Rapor PDF</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur judul resmi, tempat & tanggal penerbitan rapor, dan catatan kaki dokumen A4.
          </p>
        </div>

        <form onSubmit={handleSavePrintConfig} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Judul Rapor</label>
            <input
              type="text"
              value={printDraft.judul_rapor}
              onChange={(e) => setPrintDraft({ ...printDraft, judul_rapor: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tempat Penerbitan
            </label>
            <input
              type="text"
              value={printDraft.tempat_terbit}
              onChange={(e) => setPrintDraft({ ...printDraft, tempat_terbit: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal Penerbitan Rapor
            </label>
            <input
              type="date"
              value={printDraft.tanggal_terbit}
              onChange={(e) => setPrintDraft({ ...printDraft, tanggal_terbit: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Catatan Kaki PDF
            </label>
            <input
              type="text"
              value={printDraft.catatan_kaki}
              onChange={(e) => setPrintDraft({ ...printDraft, catatan_kaki: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={printDraft.tampilkan_foto_siswa}
                onChange={(e) =>
                  setPrintDraft({ ...printDraft, tampilkan_foto_siswa: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-700"
              />
              <span>Tampilkan foto peserta didik di halaman 1 rapor PDF</span>
            </label>
            <button
              type="submit"
              disabled={isSyncing}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Simpan Pengaturan Rapor
            </button>
          </div>
        </form>
      </section>

      {/* Backup & Restore */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Backup & Pemulihan Database Google Sheets
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cadangkan seluruh 18 sheet ke folder Google Drive 07_BACKUP atau unduh berkas JSON.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadLocalBackup}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh JSON
            </button>
            <label className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
              <HardDriveUpload className="w-3.5 h-3.5" />
              Pulihkan dari File
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleRestoreFromLocalFile}
              />
            </label>
            <button
              type="button"
              disabled={creatingBackup}
              onClick={handleCreateBackup}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
            >
              {creatingBackup ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DatabaseBackup className="w-3.5 h-3.5" />
              )}
              Cadangkan ke Google Drive
            </button>
          </div>
        </div>

        {loadingBackups ? (
          <p className="text-xs text-slate-500 py-4">Memuat daftar cadangan dari Drive...</p>
        ) : backups.length === 0 ? (
          <EmptyState
            title="Belum ada cadangan di folder 07_BACKUP"
            description="Klik 'Cadangkan ke Google Drive' untuk menyimpan salinan lengkap seluruh tabel database."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {backups.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="font-mono font-medium text-slate-900 truncate">{b.name}</p>
                  <p className="text-slate-500 mt-0.5">
                    {b.createdTime ? new Date(b.createdTime).toLocaleString('id-ID') : '-'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestoreFromDrive(b)}
                  className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 inline-flex items-center gap-1.5 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Pulihkan Snapshot
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Google Sheets & Drive Links */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <h3 className="text-sm font-bold text-slate-900">Tautan Google Sheets & Drive Lembaga</h3>
        <div className="mt-3 flex flex-wrap gap-3 text-xs">
          {spreadsheetId && (
            <a
              href={`https://docs.google.com/spreadsheets/d/${spreadsheetId}`}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-medium inline-flex items-center gap-1.5"
            >
              Buka Google Sheets Database
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
          {driveFolders?.rootId && (
            <a
              href={`https://drive.google.com/drive/folders/${driveFolders.rootId}`}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-medium inline-flex items-center gap-1.5"
            >
              Buka Folder Drive E-RAPOR SKB GIANYAR
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </section>
    </div>
  );
};

export const ManajemenPenggunaView: React.FC = () => {
  const { db, session, saveRow, removeRow, notify, requestConfirm, isSyncing } = useErapor();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);

  const [username, setUsername] = useState('');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Tutor/Pendidik');
  const [status, setStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [password, setPassword] = useState('');
  const [linkedEntityId, setLinkedEntityId] = useState('');

  const openAdd = () => {
    setEditingUser(null);
    setUsername('');
    setNama('');
    setEmail('');
    setRole('Tutor/Pendidik');
    setStatus('Aktif');
    setPassword('');
    setLinkedEntityId('');
    setModalOpen(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditingUser(u);
    setUsername(u.username);
    setNama(u.nama);
    setEmail(u.email);
    setRole(u.role);
    setStatus(u.status);
    setPassword('');
    setLinkedEntityId(u.linked_entity_id || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser && password.length < 8) {
      notify('error', 'Kata sandi minimal 8 karakter');
      return;
    }
    if (editingUser && password && password.length < 8) {
      notify('error', 'Kata sandi baru minimal 8 karakter');
      return;
    }

    const passwordHash = password
      ? await hashPassword(password)
      : editingUser?.password_hash || '';

    const record: UserAccount = {
      user_id: editingUser?.user_id || generateId('USR'),
      username: username.trim(),
      password_hash: passwordHash,
      role,
      nama: nama.trim(),
      email: email.trim(),
      status,
      foto_id: editingUser?.foto_id || '',
      linked_entity_id: linkedEntityId,
    };

    await saveRow(
      'USERS',
      'user_id',
      record as unknown as Record<string, unknown>,
      `${editingUser ? 'Memperbarui' : 'Menambah'} akun ${record.username} (${record.role})`
    );
    setModalOpen(false);
    notify('success', 'Data pengguna tersimpan');
  };

  const handleDelete = (u: UserAccount) => {
    if (u.user_id === session?.user.user_id) {
      notify('error', 'Tidak dapat menghapus akun yang sedang digunakan');
      return;
    }
    requestConfirm({
      title: 'Hapus Akun Pengguna?',
      message: `Hapus akun "${u.nama}" (${u.username}) dari sheet USERS?`,
      confirmLabel: 'Hapus Pengguna',
      danger: true,
      onConfirm: async () => {
        await removeRow('USERS', 'user_id', u.user_id, `Menghapus akun ${u.username}`);
        notify('success', 'Akun pengguna dihapus');
      },
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Manajemen Pengguna & Hak Akses</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola akun Administrator, Kepala SKB, Tutor, Wali Kelas, dan Peserta Didik dengan
            enkripsi kata sandi PBKDF2-SHA256.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Pengguna
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 pr-4 font-semibold">Nama Pengguna</th>
              <th className="py-2.5 pr-4 font-semibold">Username</th>
              <th className="py-2.5 pr-4 font-semibold">Peran / Role</th>
              <th className="py-2.5 pr-4 font-semibold">Email</th>
              <th className="py-2.5 pr-4 font-semibold">Status</th>
              <th className="py-2.5 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {db.users.map((u) => (
              <tr key={u.user_id} className="hover:bg-slate-50/70">
                <td className="py-2.5 pr-4">
                  <div className="flex items-center gap-2.5">
                    <DriveImage
                      fileId={u.foto_id}
                      initials={u.nama}
                      alt={u.nama}
                      className="w-8 h-8 rounded-full object-cover border border-slate-200"
                    />
                    <span className="font-semibold text-slate-900">{u.nama}</span>
                  </div>
                </td>
                <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">{u.username}</td>
                <td className="py-2.5 pr-4 text-xs font-medium text-blue-700">{u.role}</td>
                <td className="py-2.5 pr-4 text-xs text-slate-600">{u.email || '-'}</td>
                <td className="py-2.5 pr-4 text-xs font-medium text-slate-700">{u.status}</td>
                <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(u)}
                    className="p-1.5 text-slate-600 hover:text-red-600 rounded-lg hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingUser ? 'Ubah Akun Pengguna' : 'Tambah Akun Pengguna'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(role === 'Tutor/Pendidik' || role === 'Wali Kelas') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tautkan ke Data Tutor (untuk filter kelas/wali)
                  </label>
                  <select
                    value={linkedEntityId}
                    onChange={(e) => setLinkedEntityId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Opsional: Pilih Tutor --</option>
                    {db.tutor.map((t) => (
                      <option key={t.tutor_id} value={t.tutor_id}>
                        {t.nama_tutor}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {role === 'Peserta Didik' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tautkan ke Data Peserta Didik
                  </label>
                  <select
                    value={linkedEntityId}
                    onChange={(e) => setLinkedEntityId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih Peserta Didik --</option>
                    {db.pesertaDidik.map((s) => (
                      <option key={s.peserta_id} value={s.peserta_id}>
                        {s.nama_lengkap} ({s.nisn || s.nis || '-'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Nonaktif')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingUser
                    ? 'Kata Sandi Baru (kosongkan jika tidak diubah)'
                    : 'Kata Sandi (min. 8 karakter)'}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
