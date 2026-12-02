import React, { useMemo, useState } from 'react';
import { Edit3, Download, FileUp, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { exportObjectsToXlsx, readSpreadsheetRows } from '../../utils/excelHelper';
import { useErapor } from '../../context/EraporContext';
import { PesertaDidik } from '../../types/erapor';
import { generateId, validateUploadFile } from '../../utils/crypto';
import { DriveImage, EmptyState, SearchPaginationBar } from '../common/UIPrimitives';

const EMPTY_FORM: Omit<PesertaDidik, 'peserta_id'> = {
  nis: '',
  nisn: '',
  nama_lengkap: '',
  jenis_kelamin: 'L',
  tempat_lahir: '',
  tanggal_lahir: '',
  agama: 'Hindu',
  alamat: '',
  nama_ayah: '',
  nama_ibu: '',
  pekerjaan_orang_tua: '',
  nomor_telepon: '',
  rombel_id: '',
  fase: 'Fase A',
  status: 'Aktif',
  foto_id: '',
};

export const PesertaDidikView: React.FC = () => {
  const {
    db,
    session,
    saveRow,
    saveBatchRows,
    removeRow,
    uploadDriveAsset,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const [search, setSearch] = useState('');
  const [filterRombel, setFilterRombel] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PesertaDidik, 'peserta_id'>>(EMPTY_FORM);
  const [uploadingFoto, setUploadingFoto] = useState(false);

  const canEdit =
    session?.user.role === 'Super Administrator' ||
    session?.user.role === 'Administrator';

  // RBAC scoping: Tutor sees classes they teach, Wali Kelas sees their homeroom
  const scopedStudents = useMemo(() => {
    if (!session) return [];
    if (
      session.user.role === 'Super Administrator' ||
      session.user.role === 'Administrator' ||
      session.user.role === 'Kepala Satuan Pendidikan'
    ) {
      return db.pesertaDidik;
    }
    if (session.user.role === 'Wali Kelas') {
      const waliRombelIds = new Set(
        db.rombel
          .filter(
            (r) =>
              r.wali_kelas_id === session.user.linked_entity_id ||
              r.wali_kelas_id === session.user.user_id
          )
          .map((r) => r.rombel_id)
      );
      return db.pesertaDidik.filter((s) => waliRombelIds.has(s.rombel_id));
    }
    if (session.user.role === 'Tutor/Pendidik') {
      const taughtRombels = new Set(
        db.penugasanTutor
          .filter((p) => p.tutor_id === session.user.linked_entity_id)
          .map((p) => p.rombel_id)
      );
      return db.pesertaDidik.filter((s) => taughtRombels.has(s.rombel_id));
    }
    return [];
  }, [db.pesertaDidik, db.rombel, db.penugasanTutor, session]);

  const rombelMap = useMemo(
    () => new Map(db.rombel.map((r) => [r.rombel_id, r])),
    [db.rombel]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (filterRombel !== 'ALL' && s.rombel_id !== filterRombel) return false;
      if (!q) return true;
      return (
        s.nama_lengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, search, filterRombel]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      rombel_id: db.rombel[0]?.rombel_id || '',
      fase: db.rombel[0]?.fase || 'Fase A',
    });
    setModalOpen(true);
  };

  const openEdit = (s: PesertaDidik) => {
    setEditingId(s.peserta_id);
    const { peserta_id: _id, ...rest } = s;
    setForm(rest);
    setModalOpen(true);
  };

  const handleUploadFoto = async (file: File | undefined) => {
    if (!file) return;
    const check = validateUploadFile(file, 'image');
    if (!check.valid) {
      notify('error', 'Berkas tidak valid', check.error);
      return;
    }
    setUploadingFoto(true);
    try {
      const fileId = await uploadDriveAsset(
        'fotoPesertaDidikId',
        file,
        `foto_pd_${Date.now()}_${file.name}`,
        file.type
      );
      setForm((prev) => ({ ...prev, foto_id: fileId }));
      notify('success', 'Foto peserta didik diunggah ke Drive');
    } catch (err: unknown) {
      notify('error', 'Gagal mengunggah foto', err instanceof Error ? err.message : undefined);
    } finally {
      setUploadingFoto(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: PesertaDidik = {
      peserta_id: editingId || generateId('PD'),
      ...form,
    };
    await saveRow(
      'PESERTA_DIDIK',
      'peserta_id',
      record as unknown as Record<string, unknown>,
      `${editingId ? 'Memperbarui' : 'Menambah'} peserta didik ${record.nama_lengkap}`
    );
    setModalOpen(false);
    notify('success', 'Data peserta didik tersimpan');
  };

  const handleDelete = (s: PesertaDidik) => {
    requestConfirm({
      title: 'Hapus Peserta Didik?',
      message: `Hapus data ${s.nama_lengkap} (NISN: ${s.nisn || '-'}) dari Google Sheets?`,
      confirmLabel: 'Hapus Data',
      danger: true,
      onConfirm: async () => {
        await removeRow(
          'PESERTA_DIDIK',
          'peserta_id',
          s.peserta_id,
          `Menghapus peserta didik ${s.nama_lengkap}`
        );
        notify('success', 'Data peserta didik dihapus');
      },
    });
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rows = await readSpreadsheetRows(file);
      if (rows.length === 0) {
        notify('error', 'Berkas kosong', 'Tidak ada baris data pada file Excel/CSV.');
        return;
      }

      const records: PesertaDidik[] = rows
        .filter((r) => r.nama_lengkap || r['Nama Lengkap'])
        .map((r) => ({
          peserta_id: generateId('PD'),
          nis: String(r.nis || r.NIS || ''),
          nisn: String(r.nisn || r.NISN || ''),
          nama_lengkap: String(r.nama_lengkap || r['Nama Lengkap'] || ''),
          jenis_kelamin: String(r.jenis_kelamin || r.JK || 'L').toUpperCase() === 'P' ? 'P' : 'L',
          tempat_lahir: String(r.tempat_lahir || r['Tempat Lahir'] || ''),
          tanggal_lahir: String(r.tanggal_lahir || r['Tanggal Lahir'] || ''),
          agama: String(r.agama || r.Agama || 'Hindu'),
          alamat: String(r.alamat || r.Alamat || ''),
          nama_ayah: String(r.nama_ayah || r['Nama Ayah'] || ''),
          nama_ibu: String(r.nama_ibu || r['Nama Ibu'] || ''),
          pekerjaan_orang_tua: String(r.pekerjaan_orang_tua || ''),
          nomor_telepon: String(r.nomor_telepon || r.Telepon || ''),
          rombel_id: String(r.rombel_id || db.rombel[0]?.rombel_id || ''),
          fase: String(r.fase || r.Fase || 'Fase A'),
          status: 'Aktif',
          foto_id: '',
        }));

      requestConfirm({
        title: `Impor ${records.length} Peserta Didik?`,
        message: `Sebanyak ${records.length} data peserta didik akan ditambahkan ke Google Sheets.`,
        confirmLabel: 'Impor Sekarang',
        onConfirm: async () => {
          await saveBatchRows(
            'PESERTA_DIDIK',
            'peserta_id',
            records as unknown as Array<Record<string, unknown>>,
            `Impor massal ${records.length} peserta didik`
          );
          notify('success', `${records.length} peserta didik berhasil diimpor`);
        },
      });
    } catch {
      notify('error', 'Gagal membaca berkas Excel/CSV');
    }
  };

  const handleExportTemplate = async () => {
    await exportObjectsToXlsx(
      [
        {
          nis: '',
          nisn: '',
          nama_lengkap: '',
          jenis_kelamin: 'L',
          tempat_lahir: '',
          tanggal_lahir: 'YYYY-MM-DD',
          agama: '',
          alamat: '',
          nama_ayah: '',
          nama_ibu: '',
          pekerjaan_orang_tua: '',
          nomor_telepon: '',
          rombel_id: db.rombel[0]?.rombel_id || '',
          fase: 'Fase A',
        },
      ],
      'Template_Peserta_Didik',
      'Template_Import_Peserta_Didik_Paket_A.xlsx'
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Data Peserta Didik Paket A</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daftar warga belajar Pendidikan Kesetaraan Paket A beserta penempatan rombel & fase.
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportTemplate}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Template
            </button>
            <label className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <FileUp className="w-3.5 h-3.5" />
              Impor Excel
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleImportExcel}
              />
            </label>
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Peserta Didik
            </button>
          </div>
        )}
      </div>

      <SearchPaginationBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama, NIS, atau NISN..."
        totalItems={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        extraFilters={
          <select
            value={filterRombel}
            onChange={(e) => {
              setFilterRombel(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Rombel</option>
            {db.rombel.map((r) => (
              <option key={r.rombel_id} value={r.rombel_id}>
                {r.nama_rombel}
              </option>
            ))}
          </select>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data peserta didik"
          description="Tambahkan peserta didik secara manual atau impor daftar warga belajar melalui berkas Excel."
          actionLabel={canEdit ? 'Tambah Peserta Didik Pertama' : undefined}
          onAction={canEdit ? openAdd : undefined}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Peserta Didik</th>
                <th className="py-2.5 pr-4 font-semibold">NIS / NISN</th>
                <th className="py-2.5 pr-4 font-semibold">JK</th>
                <th className="py-2.5 pr-4 font-semibold">Rombel / Fase</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                {canEdit && <th className="py-2.5 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((s) => (
                <tr key={s.peserta_id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-3">
                      <DriveImage
                        fileId={s.foto_id}
                        initials={s.nama_lengkap}
                        alt={s.nama_lengkap}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{s.nama_lengkap}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {s.tempat_lahir || '-'}
                          {s.tanggal_lahir ? `, ${s.tanggal_lahir}` : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-700 tabular-nums">
                    <div>NIS: {s.nis || '-'}</div>
                    <div className="text-slate-500">NISN: {s.nisn || '-'}</div>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-700">{s.jenis_kelamin}</td>
                  <td className="py-2.5 pr-4 text-xs">
                    <p className="font-medium text-slate-900">
                      {rombelMap.get(s.rombel_id)?.nama_rombel || '-'}
                    </p>
                    <p className="text-slate-500">{s.fase || '-'}</p>
                  </td>
                  <td className="py-2.5 pr-4 text-xs font-medium text-slate-700">{s.status}</td>
                  {canEdit && (
                    <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                        title="Ubah data"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
                        className="p-1.5 text-slate-600 hover:text-red-600 rounded-lg hover:bg-red-50"
                        title="Hapus data"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-2xl w-full p-6 my-8 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Ubah Data Peserta Didik' : 'Tambah Peserta Didik'}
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
              <div className="flex items-center gap-4 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <DriveImage
                  fileId={form.foto_id}
                  initials={form.nama_lengkap || 'PD'}
                  alt="Foto Peserta Didik"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200"
                />
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Foto Profil Peserta Didik
                  </p>
                  <label className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                    {uploadingFoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{uploadingFoto ? 'Mengunggah...' : 'Unggah ke Google Drive'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      disabled={uploadingFoto}
                      onChange={(e) => handleUploadFoto(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nama_lengkap}
                    onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
                  <input
                    type="text"
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
                  <input
                    type="text"
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">Agama</label>
                  <input
                    type="text"
                    value={form.agama}
                    onChange={(e) => setForm({ ...form, agama: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={form.tempat_lahir}
                    onChange={(e) => setForm({ ...form, tempat_lahir: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    value={form.tanggal_lahir}
                    onChange={(e) => setForm({ ...form, tanggal_lahir: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Rombongan Belajar
                  </label>
                  <select
                    value={form.rombel_id}
                    onChange={(e) => {
                      const chosen = rombelMap.get(e.target.value);
                      setForm({
                        ...form,
                        rombel_id: e.target.value,
                        fase: chosen?.fase || form.fase,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih Rombel --</option>
                    {db.rombel.map((r) => (
                      <option key={r.rombel_id} value={r.rombel_id}>
                        {r.nama_rombel} ({r.fase})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fase</label>
                  <select
                    value={form.fase}
                    onChange={(e) => setForm({ ...form, fase: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Fase A">Fase A (Kelas 1–2)</option>
                    <option value="Fase B">Fase B (Kelas 3–4)</option>
                    <option value="Fase C">Fase C (Kelas 5–6)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ayah</label>
                  <input
                    type="text"
                    value={form.nama_ayah}
                    onChange={(e) => setForm({ ...form, nama_ayah: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nama Ibu</label>
                  <input
                    type="text"
                    value={form.nama_ibu}
                    onChange={(e) => setForm({ ...form, nama_ibu: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pekerjaan Orang Tua
                  </label>
                  <input
                    type="text"
                    value={form.pekerjaan_orang_tua}
                    onChange={(e) => setForm({ ...form, pekerjaan_orang_tua: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Telepon
                  </label>
                  <input
                    type="text"
                    value={form.nomor_telepon}
                    onChange={(e) => setForm({ ...form, nomor_telepon: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Alamat</label>
                  <input
                    type="text"
                    value={form.alamat}
                    onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as PesertaDidik['status'] })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Lulus">Lulus</option>
                    <option value="Mutasi">Mutasi</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
                >
                  {isSyncing ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
