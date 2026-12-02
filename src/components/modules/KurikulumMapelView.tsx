import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { useErapor } from '../../context/EraporContext';
import { KurikulumItem, MataPelajaran } from '../../types/erapor';
import { generateId } from '../../utils/crypto';
import { EmptyState, SearchPaginationBar } from '../common/UIPrimitives';

export const MataPelajaranView: React.FC = () => {
  const { db, saveRow, removeRow, notify, requestConfirm, isSyncing } = useErapor();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<MataPelajaran, 'mapel_id'>>({
    nama_mapel: '',
    kelompok_mapel: 'Kelompok Umum / Wajib',
    fase: 'Fase A',
    urutan: '1',
    status: 'Aktif',
  });

  const sorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.mataPelajaran]
      .sort((a, b) => Number(a.urutan || 999) - Number(b.urutan || 999))
      .filter(
        (m) =>
          !q ||
          m.nama_mapel.toLowerCase().includes(q) ||
          m.kelompok_mapel.toLowerCase().includes(q) ||
          m.fase.toLowerCase().includes(q)
      );
  }, [db.mataPelajaran, search]);

  const paged = sorted.slice((page - 1) * 12, page * 12);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      nama_mapel: '',
      kelompok_mapel: 'Kelompok Umum / Wajib',
      fase: 'Fase A',
      urutan: String(db.mataPelajaran.length + 1),
      status: 'Aktif',
    });
    setModalOpen(true);
  };

  const openEdit = (m: MataPelajaran) => {
    setEditingId(m.mapel_id);
    const { mapel_id: _id, ...rest } = m;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: MataPelajaran = { mapel_id: editingId || generateId('MPL'), ...form };
    await saveRow(
      'MATA_PELAJARAN',
      'mapel_id',
      record as unknown as Record<string, unknown>,
      `${editingId ? 'Memperbarui' : 'Menambah'} mata pelajaran ${record.nama_mapel}`
    );
    setModalOpen(false);
    notify('success', 'Mata pelajaran tersimpan');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Pengelolaan Mata Pelajaran</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Struktur mata pelajaran Pendidikan Kesetaraan Paket A yang fleksibel sesuai regulasi
            2026/2027.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Mata Pelajaran
        </button>
      </div>

      <SearchPaginationBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari nama mata pelajaran, kelompok, atau fase..."
        totalItems={sorted.length}
        page={page}
        pageSize={12}
        onPageChange={setPage}
      />

      {sorted.length === 0 ? (
        <EmptyState
          title="Belum ada mata pelajaran terdaftar"
          description="Tambahkan mata pelajaran sesuai struktur kurikulum resmi Paket A tahun pelajaran 2026/2027."
          actionLabel="Tambah Mata Pelajaran"
          onAction={openAdd}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold w-16">Urutan</th>
                <th className="py-2.5 pr-4 font-semibold">Mata Pelajaran</th>
                <th className="py-2.5 pr-4 font-semibold">Kelompok</th>
                <th className="py-2.5 pr-4 font-semibold">Fase</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((m) => (
                <tr key={m.mapel_id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-600">{m.urutan}</td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">{m.nama_mapel}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600">{m.kelompok_mapel}</td>
                  <td className="py-2.5 pr-4 text-xs font-medium text-blue-700">{m.fase}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-700">{m.status}</td>
                  <td className="py-2.5 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Hapus Mata Pelajaran?',
                          message: `Hapus mata pelajaran ${m.nama_mapel} dari Google Sheets?`,
                          confirmLabel: 'Hapus',
                          danger: true,
                          onConfirm: async () => {
                            await removeRow(
                              'MATA_PELAJARAN',
                              'mapel_id',
                              m.mapel_id,
                              `Menghapus mapel ${m.nama_mapel}`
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}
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
                  Nama Mata Pelajaran
                </label>
                <input
                  type="text"
                  required
                  value={form.nama_mapel}
                  onChange={(e) => setForm({ ...form, nama_mapel: e.target.value })}
                  placeholder="Contoh: Pendidikan Pancasila / Bahasa Indonesia / Pemberdayaan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kelompok Mata Pelajaran
                </label>
                <input
                  type="text"
                  required
                  value={form.kelompok_mapel}
                  onChange={(e) => setForm({ ...form, kelompok_mapel: e.target.value })}
                  placeholder="Kelompok Umum / Pemberdayaan & Keterampilan / Muatan Lokal"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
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
                    <option value="Semua Fase">Semua Fase</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Urutan Rapor
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.urutan}
                    onChange={(e) => setForm({ ...form, urutan: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'Aktif' | 'Nonaktif' })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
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
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export const KurikulumView: React.FC = () => {
  const { db, activeTahun, saveRow, removeRow, notify, requestConfirm, isSyncing } = useErapor();
  const [search, setSearch] = useState('');
  const [filterMapel, setFilterMapel] = useState('ALL');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<KurikulumItem, 'kurikulum_id'>>({
    mapel_id: '',
    fase: 'Fase A',
    elemen: '',
    capaian_pembelajaran: '',
    tujuan_pembelajaran: '',
    indikator: '',
    tahun_berlaku: activeTahun?.tahun_pelajaran || '2026/2027',
  });

  const mapelMap = useMemo(
    () => new Map(db.mataPelajaran.map((m) => [m.mapel_id, m.nama_mapel])),
    [db.mataPelajaran]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.kurikulum.filter((k) => {
      if (filterMapel !== 'ALL' && k.mapel_id !== filterMapel) return false;
      if (!q) return true;
      return (
        k.elemen.toLowerCase().includes(q) ||
        k.tujuan_pembelajaran.toLowerCase().includes(q) ||
        k.capaian_pembelajaran.toLowerCase().includes(q)
      );
    });
  }, [db.kurikulum, search, filterMapel]);

  const paged = filtered.slice((page - 1) * 10, page * 10);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      mapel_id: db.mataPelajaran[0]?.mapel_id || '',
      fase: 'Fase A',
      elemen: '',
      capaian_pembelajaran: '',
      tujuan_pembelajaran: '',
      indikator: '',
      tahun_berlaku: activeTahun?.tahun_pelajaran || '2026/2027',
    });
    setModalOpen(true);
  };

  const openEdit = (k: KurikulumItem) => {
    setEditingId(k.kurikulum_id);
    const { kurikulum_id: _id, ...rest } = k;
    setForm(rest);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const record: KurikulumItem = { kurikulum_id: editingId || generateId('KUR'), ...form };
    await saveRow(
      'KURIKULUM',
      'kurikulum_id',
      record as unknown as Record<string, unknown>,
      `${editingId ? 'Memperbarui' : 'Menambah'} TP Kurikulum ${record.elemen}`
    );
    setModalOpen(false);
    notify('success', 'Elemen kurikulum (CP & TP) tersimpan');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Kurikulum Merdeka — Capaian & Tujuan Pembelajaran
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola Elemen, Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP), dan Indikator
            KKTP per mata pelajaran dan fase.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah CP / TP
        </button>
      </div>

      <SearchPaginationBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Cari elemen, CP, atau tujuan pembelajaran..."
        totalItems={filtered.length}
        page={page}
        pageSize={10}
        onPageChange={setPage}
        extraFilters={
          <select
            value={filterMapel}
            onChange={(e) => {
              setFilterMapel(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Mata Pelajaran</option>
            {db.mataPelajaran.map((m) => (
              <option key={m.mapel_id} value={m.mapel_id}>
                {m.nama_mapel}
              </option>
            ))}
          </select>
        }
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada Tujuan Pembelajaran (TP)"
          description="Tambahkan CP dan TP agar tutor dapat memilih target kompetensi saat menginput nilai dan menyusun deskripsi rapor otomatis."
          actionLabel="Tambah CP & TP Pertama"
          onAction={openAdd}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Mata Pelajaran & Fase</th>
                <th className="py-2.5 pr-4 font-semibold">Elemen</th>
                <th className="py-2.5 pr-4 font-semibold">Tujuan Pembelajaran (TP)</th>
                <th className="py-2.5 pr-4 font-semibold">Indikator Ketercapaian</th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paged.map((k) => (
                <tr key={k.kurikulum_id} className="hover:bg-slate-50/70 align-top">
                  <td className="py-3 pr-4 text-xs">
                    <p className="font-semibold text-slate-900">
                      {mapelMap.get(k.mapel_id) || k.mapel_id}
                    </p>
                    <p className="text-blue-700 font-medium">{k.fase}</p>
                    <p className="text-slate-400 font-mono">{k.tahun_berlaku}</p>
                  </td>
                  <td className="py-3 pr-4 text-xs font-medium text-slate-800">{k.elemen}</td>
                  <td className="py-3 pr-4 text-xs text-slate-700 max-w-sm">
                    <p className="font-medium text-slate-900">{k.tujuan_pembelajaran}</p>
                    {k.capaian_pembelajaran && (
                      <p className="text-slate-500 mt-1 line-clamp-2">
                        CP: {k.capaian_pembelajaran}
                      </p>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600 max-w-xs">{k.indikator || '-'}</td>
                  <td className="py-3 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => openEdit(k)}
                      className="p-1.5 text-slate-600 hover:text-blue-700 rounded-lg hover:bg-blue-50"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Hapus Tujuan Pembelajaran?',
                          message: `Hapus TP "${k.tujuan_pembelajaran}" dari Google Sheets?`,
                          confirmLabel: 'Hapus',
                          danger: true,
                          onConfirm: async () => {
                            await removeRow(
                              'KURIKULUM',
                              'kurikulum_id',
                              k.kurikulum_id,
                              `Menghapus TP ${k.elemen}`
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 my-8 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Ubah Data Kurikulum' : 'Tambah CP & TP Kurikulum'}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mata Pelajaran
                  </label>
                  <select
                    required
                    value={form.mapel_id}
                    onChange={(e) => setForm({ ...form, mapel_id: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih Mata Pelajaran --</option>
                    {db.mataPelajaran.map((m) => (
                      <option key={m.mapel_id} value={m.mapel_id}>
                        {m.nama_mapel} ({m.fase})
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
                    <option value="Fase A">Fase A</option>
                    <option value="Fase B">Fase B</option>
                    <option value="Fase C">Fase C</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Elemen</label>
                  <input
                    type="text"
                    required
                    value={form.elemen}
                    onChange={(e) => setForm({ ...form, elemen: e.target.value })}
                    placeholder="Contoh: Bilangan / Membaca dan Memirsa"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tahun Berlaku
                  </label>
                  <input
                    type="text"
                    value={form.tahun_berlaku}
                    onChange={(e) => setForm({ ...form, tahun_berlaku: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Capaian Pembelajaran (CP)
                </label>
                <textarea
                  rows={2}
                  value={form.capaian_pembelajaran}
                  onChange={(e) => setForm({ ...form, capaian_pembelajaran: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tujuan Pembelajaran (TP)
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.tujuan_pembelajaran}
                  onChange={(e) => setForm({ ...form, tujuan_pembelajaran: e.target.value })}
                  placeholder="Contoh: Memahami bilangan cacah serta melakukan operasi penjumlahan dan pengurangan"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indikator Ketercapaian (KKTP)
                </label>
                <input
                  type="text"
                  value={form.indikator}
                  onChange={(e) => setForm({ ...form, indikator: e.target.value })}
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
                  Simpan Kurikulum
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
