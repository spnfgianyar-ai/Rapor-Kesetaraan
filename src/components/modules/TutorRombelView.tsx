import React, { useMemo, useState } from 'react';
import { Edit3, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { useErapor } from '../../context/EraporContext';
import { PenugasanTutor, Rombel, Tutor } from '../../types/erapor';
import { generateId, validateUploadFile } from '../../utils/crypto';
import { DriveImage, EmptyState, SearchPaginationBar } from '../common/UIPrimitives';

export const TutorView: React.FC = () => {
  const { db, activeTahun, saveRow, removeRow, uploadDriveAsset, notify, requestConfirm, isSyncing } =
    useErapor();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [uploadingTtd, setUploadingTtd] = useState(false);

  const [form, setForm] = useState<Omit<Tutor, 'tutor_id'>>({
    nuptk: '',
    nama_tutor: '',
    jenis_kelamin: 'L',
    pendidikan: 'S1',
    email: '',
    nomor_hp: '',
    jabatan: 'Tutor Paket A',
    foto_id: '',
    ttd_id: '',
  });

  // Penugasan Tutor State
  const [assignTutorId, setAssignTutorId] = useState('');
  const [assignMapelId, setAssignMapelId] = useState('');
  const [assignRombelId, setAssignRombelId] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.tutor.filter(
      (t) =>
        !q ||
        t.nama_tutor.toLowerCase().includes(q) ||
        t.nuptk.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q)
    );
  }, [db.tutor, search]);

  const paged = filtered.slice((page - 1) * 10, page * 10);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      nuptk: '',
      nama_tutor: '',
      jenis_kelamin: 'L',
      pendidikan: 'S1',
      email: '',
      nomor_hp: '',
      jabatan: 'Tutor Paket A',
      foto_id: '',
      ttd_id: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Tutor) => {
    setEditingId(t.tutor_id);
    const { tutor_id: _id, ...rest } = t;
    setForm(rest);
    setModalOpen(true);
  };

  const handleUpload = async (file: File | undefined, kind: 'foto' | 'ttd') => {
    if (!file) return;
    const check = validateUploadFile(file, 'image');
    if (!check.valid) {
      notify('error', 'Berkas tidak valid', check.error);
      return;
    }
    if (kind === 'foto') setUploadingFoto(true);
    else setUploadingTtd(true);
    try {
      const id = await uploadDriveAsset(
        kind === 'foto' ? 'fotoTutorId' : 'tandaTanganId',
        file,
        `${kind}_tutor_${Date.now()}_${file.name}`,
        file.type
      );
      setForm((prev) => ({
        ...prev,
        [kind === 'foto' ? 'foto_id' : 'ttd_id']: id,
      }));
      notify('success', `${kind === 'foto' ? 'Foto' : 'Tanda tangan'} diunggah ke Google Drive`);
    } catch (err: unknown) {
      notify('error', 'Gagal mengunggah', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingFoto(false);
      setUploadingTtd(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: Tutor = { tutor_id: editingId || generateId('TTR'), ...form };
    await saveRow(
      'TUTOR',
      'tutor_id',
      record as unknown as Record<string, unknown>,
      `${editingId ? 'Memperbarui' : 'Menambah'} data tutor ${record.nama_tutor}`
    );
    setModalOpen(false);
    notify('success', 'Data tutor tersimpan');
  };

  const handleDelete = (t: Tutor) => {
    requestConfirm({
      title: 'Hapus Data Tutor?',
      message: `Hapus tutor ${t.nama_tutor} dari Google Sheets?`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        await removeRow('TUTOR', 'tutor_id', t.tutor_id, `Menghapus tutor ${t.nama_tutor}`);
        notify('success', 'Data tutor dihapus');
      },
    });
  };

  const handleAddPenugasan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTutorId || !assignMapelId || !assignRombelId) return;
    const record: PenugasanTutor = {
      penugasan_id: generateId('PGS'),
      tutor_id: assignTutorId,
      mapel_id: assignMapelId,
      rombel_id: assignRombelId,
      tahun_pelajaran: activeTahun?.tahun_pelajaran || '2026/2027',
    };
    await saveRow(
      'PENUGASAN_TUTOR',
      'penugasan_id',
      record as unknown as Record<string, unknown>,
      'Menetapkan penugasan mengajar tutor'
    );
    notify('success', 'Penugasan tutor tersimpan');
  };

  const tutorMap = new Map(db.tutor.map((t) => [t.tutor_id, t.nama_tutor]));
  const mapelMap = new Map(db.mataPelajaran.map((m) => [m.mapel_id, m.nama_mapel]));
  const rombelMap = new Map(db.rombel.map((r) => [r.rombel_id, r.nama_rombel]));

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Data Tutor / Pendidik</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Profil pendidik dan pamong belajar Pendidikan Kesetaraan Paket A.
            </p>
          </div>
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Tutor
          </button>
        </div>

        <SearchPaginationBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Cari nama tutor, NUPTK, atau email..."
          totalItems={filtered.length}
          page={page}
          pageSize={10}
          onPageChange={setPage}
        />

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada data tutor"
            description="Tambahkan tutor atau pendidik agar dapat ditugaskan sebagai pengajar mata pelajaran maupun wali kelas."
            actionLabel="Tambah Tutor Pertama"
            onAction={openAdd}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Nama Tutor</th>
                  <th className="py-2.5 pr-4 font-semibold">NUPTK / NIP</th>
                  <th className="py-2.5 pr-4 font-semibold">Jabatan & Pendidikan</th>
                  <th className="py-2.5 pr-4 font-semibold">Kontak</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((t) => (
                  <tr key={t.tutor_id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4">
                      <div className="flex items-center gap-3">
                        <DriveImage
                          fileId={t.foto_id}
                          initials={t.nama_tutor}
                          alt={t.nama_tutor}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <span className="font-semibold text-slate-900">{t.nama_tutor}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-700">
                      {t.nuptk || '-'}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      <p className="text-slate-900 font-medium">{t.jabatan}</p>
                      <p className="text-slate-500">{t.pendidikan}</p>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-600">
                      <p>{t.email || '-'}</p>
                      <p className="font-mono">{t.nomor_hp || '-'}</p>
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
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
        )}
      </section>

      {/* Penugasan Mengajar Tutor */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Penugasan Tutor Mengajar</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Menentukan mata pelajaran dan rombongan belajar yang diampu setiap tutor pada TP{' '}
            {activeTahun?.tahun_pelajaran || '-'}.
          </p>
        </div>

        <form onSubmit={handleAddPenugasan} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            required
            value={assignTutorId}
            onChange={(e) => setAssignTutorId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Pilih Tutor --</option>
            {db.tutor.map((t) => (
              <option key={t.tutor_id} value={t.tutor_id}>
                {t.nama_tutor}
              </option>
            ))}
          </select>
          <select
            required
            value={assignMapelId}
            onChange={(e) => setAssignMapelId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Pilih Mata Pelajaran --</option>
            {db.mataPelajaran.map((m) => (
              <option key={m.mapel_id} value={m.mapel_id}>
                {m.nama_mapel} ({m.fase})
              </option>
            ))}
          </select>
          <select
            required
            value={assignRombelId}
            onChange={(e) => setAssignRombelId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Pilih Rombel --</option>
            {db.rombel.map((r) => (
              <option key={r.rombel_id} value={r.rombel_id}>
                {r.nama_rombel}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isSyncing}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
          >
            Tetapkan Tugas
          </button>
        </form>

        {db.penugasanTutor.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Tutor</th>
                  <th className="py-2 pr-4 font-semibold">Mata Pelajaran</th>
                  <th className="py-2 pr-4 font-semibold">Rombel</th>
                  <th className="py-2 pr-4 font-semibold">Tahun Pelajaran</th>
                  <th className="py-2 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {db.penugasanTutor.map((p) => (
                  <tr key={p.penugasan_id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">
                      {tutorMap.get(p.tutor_id) || p.tutor_id}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">
                      {mapelMap.get(p.mapel_id) || p.mapel_id}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">
                      {rombelMap.get(p.rombel_id) || p.rombel_id}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                      {p.tahun_pelajaran}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: 'Hapus Penugasan Tutor?',
                            message: 'Hapus penugasan mengajar ini dari Google Sheets?',
                            confirmLabel: 'Hapus',
                            danger: true,
                            onConfirm: async () => {
                              await removeRow(
                                'PENUGASAN_TUTOR',
                                'penugasan_id',
                                p.penugasan_id,
                                'Menghapus penugasan tutor'
                              );
                            },
                          })
                        }
                        className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Tutor */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 my-8 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Ubah Data Tutor' : 'Tambah Tutor'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                  <DriveImage
                    fileId={form.foto_id}
                    initials={form.nama_tutor || 'TR'}
                    alt="Foto Tutor"
                    className="w-12 h-12 rounded-full object-cover border border-slate-200"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Foto Tutor</p>
                    <label className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-white border border-blue-200 rounded cursor-pointer">
                      {uploadingFoto ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                      <span>Unggah</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUpload(e.target.files?.[0], 'foto')}
                      />
                    </label>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center gap-3">
                  <DriveImage
                    fileId={form.ttd_id}
                    initials="TTD"
                    alt="Tanda Tangan Tutor"
                    className="w-16 h-12 rounded object-contain bg-white border border-slate-200"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-800">Tanda Tangan</p>
                    <label className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-white border border-blue-200 rounded cursor-pointer">
                      {uploadingTtd ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                      <span>Unggah</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUpload(e.target.files?.[0], 'ttd')}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap & Gelar
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nama_tutor}
                    onChange={(e) => setForm({ ...form, nama_tutor: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NUPTK / NIP
                  </label>
                  <input
                    type="text"
                    value={form.nuptk}
                    onChange={(e) => setForm({ ...form, nuptk: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={form.jenis_kelamin}
                    onChange={(e) =>
                      setForm({ ...form, jenis_kelamin: e.target.value as 'L' | 'P' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pendidikan Terakhir
                  </label>
                  <input
                    type="text"
                    value={form.pendidikan}
                    onChange={(e) => setForm({ ...form, pendidikan: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jabatan</label>
                  <input
                    type="text"
                    value={form.jabatan}
                    onChange={(e) => setForm({ ...form, jabatan: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nomor HP</label>
                  <input
                    type="text"
                    value={form.nomor_hp}
                    onChange={(e) => setForm({ ...form, nomor_hp: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Simpan Tutor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const RombelView: React.FC = () => {
  const { db, activeTahun, saveRow, removeRow, notify, requestConfirm, isSyncing } = useErapor();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Rombel, 'rombel_id'>>({
    nama_rombel: '',
    fase: 'Fase A',
    tingkat: 'Tingkatan 1 / Setara SD Kelas 1-2',
    tahun_pelajaran: activeTahun?.tahun_pelajaran || '2026/2027',
    semester: activeTahun?.semester || 'Ganjil',
    wali_kelas_id: '',
  });

  const tutorMap = new Map(db.tutor.map((t) => [t.tutor_id, t.nama_tutor]));

  const openAdd = () => {
    setEditingId(null);
    setForm({
      nama_rombel: '',
      fase: 'Fase A',
      tingkat: 'Kelas 1',
      tahun_pelajaran: activeTahun?.tahun_pelajaran || '2026/2027',
      semester: activeTahun?.semester || 'Ganjil',
      wali_kelas_id: db.tutor[0]?.tutor_id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (r: Rombel) => {
    setEditingId(r.rombel_id);
    const { rombel_id: _id, ...rest } = r;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: Rombel = { rombel_id: editingId || generateId('RML'), ...form };
    await saveRow(
      'ROMBEL',
      'rombel_id',
      record as unknown as Record<string, unknown>,
      `${editingId ? 'Memperbarui' : 'Menambah'} rombel ${record.nama_rombel}`
    );
    setModalOpen(false);
    notify('success', 'Data rombongan belajar tersimpan');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Rombongan Belajar Paket A</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pengelolaan kelas belajar, fase Kurikulum Merdeka, dan penetapan wali kelas.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Rombel
        </button>
      </div>

      {db.rombel.length === 0 ? (
        <EmptyState
          title="Belum ada rombongan belajar"
          description="Buat rombongan belajar seperti Paket A Fase A, Fase B, atau Fase C untuk menempatkan peserta didik."
          actionLabel="Buat Rombel Pertama"
          onAction={openAdd}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Nama Rombel</th>
                <th className="py-2.5 pr-4 font-semibold">Fase / Tingkat</th>
                <th className="py-2.5 pr-4 font-semibold">Periode</th>
                <th className="py-2.5 pr-4 font-semibold">Wali Kelas</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Jumlah Siswa</th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.rombel.map((r) => {
                const count = db.pesertaDidik.filter(
                  (p) => p.rombel_id === r.rombel_id && p.status === 'Aktif'
                ).length;
                return (
                  <tr key={r.rombel_id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-semibold text-slate-900">{r.nama_rombel}</td>
                    <td className="py-3 pr-4 text-xs">
                      <span className="font-medium text-blue-700">{r.fase}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className="text-slate-600">{r.tingkat}</span>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                      {r.tahun_pelajaran} · {r.semester}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      {tutorMap.get(r.wali_kelas_id) || '-'}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {count}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm({
                            title: 'Hapus Rombongan Belajar?',
                            message: `Hapus rombel ${r.nama_rombel} dari Google Sheets?`,
                            confirmLabel: 'Hapus',
                            danger: true,
                            onConfirm: async () => {
                              await removeRow(
                                'ROMBEL',
                                'rombel_id',
                                r.rombel_id,
                                `Menghapus rombel ${r.nama_rombel}`
                              );
                            },
                          })
                        }
                        className="p-1.5 text-slate-600 hover:text-red-600 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Ubah Rombongan Belajar' : 'Tambah Rombongan Belajar'}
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Rombel</label>
                <input
                  type="text"
                  required
                  value={form.nama_rombel}
                  onChange={(e) => setForm({ ...form, nama_rombel: e.target.value })}
                  placeholder="Contoh: Paket A Kelas 6 (Fase C)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fase</label>
                  <select
                    value={form.fase}
                    onChange={(e) => setForm({ ...form, fase: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Fase A">Fase A</option>
                    <option value="Fase B">Fase B</option>
                    <option value="Fase C">Fase C</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tingkat / Setara Kelas
                  </label>
                  <input
                    type="text"
                    required
                    value={form.tingkat}
                    onChange={(e) => setForm({ ...form, tingkat: e.target.value })}
                    placeholder="Kelas 1–6"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Pelajaran
                  </label>
                  <input
                    type="text"
                    required
                    value={form.tahun_pelajaran}
                    onChange={(e) => setForm({ ...form, tahun_pelajaran: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
                  <select
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Wali Kelas</label>
                <select
                  value={form.wali_kelas_id}
                  onChange={(e) => setForm({ ...form, wali_kelas_id: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Wali Kelas --</option>
                  {db.tutor.map((t) => (
                    <option key={t.tutor_id} value={t.tutor_id}>
                      {t.nama_tutor}
                    </option>
                  ))}
                </select>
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
                  Simpan Rombel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
