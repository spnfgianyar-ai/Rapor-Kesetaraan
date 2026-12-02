import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { useErapor } from '../../context/EraporContext';
import { CatatanWali, Kehadiran, Kokurikuler, NilaiKokurikuler } from '../../types/erapor';
import { generateId } from '../../utils/crypto';
import { EmptyState } from '../common/UIPrimitives';

export const KehadiranView: React.FC = () => {
  const { db, activeTahun, session, saveBatchRows, notify, requestConfirm, isSyncing } = useErapor();
  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';

  const rombelList = useMemo(() => {
    if (session?.user.role === 'Wali Kelas') {
      return db.rombel.filter(
        (r) =>
          r.wali_kelas_id === session.user.linked_entity_id ||
          r.wali_kelas_id === session.user.user_id
      );
    }
    return db.rombel;
  }, [db.rombel, session]);

  const [selectedRombel, setSelectedRombel] = useState(rombelList[0]?.rombel_id || '');
  const [draft, setDraft] = useState<
    Record<string, { sakit: string; izin: string; tanpa_keterangan: string; kehadiran_id?: string }>
  >({});

  useEffect(() => {
    if (!selectedRombel && rombelList[0]) setSelectedRombel(rombelList[0].rombel_id);
  }, [rombelList, selectedRombel]);

  const students = useMemo(
    () => db.pesertaDidik.filter((s) => s.rombel_id === selectedRombel && s.status === 'Aktif'),
    [db.pesertaDidik, selectedRombel]
  );

  useEffect(() => {
    const next: Record<
      string,
      { sakit: string; izin: string; tanpa_keterangan: string; kehadiran_id?: string }
    > = {};
    students.forEach((s) => {
      const k = db.kehadiran.find(
        (item) =>
          item.peserta_id === s.peserta_id &&
          item.rombel_id === selectedRombel &&
          item.tahun_pelajaran === tp &&
          item.semester === sem
      );
      next[s.peserta_id] = {
        sakit: k?.sakit ?? '0',
        izin: k?.izin ?? '0',
        tanpa_keterangan: k?.tanpa_keterangan ?? '0',
        kehadiran_id: k?.kehadiran_id,
      };
    });
    setDraft(next);
  }, [students, db.kehadiran, selectedRombel, tp, sem]);

  const handleSave = () => {
    const records: Kehadiran[] = students.map((s) => {
      const d = draft[s.peserta_id] || { sakit: '0', izin: '0', tanpa_keterangan: '0' };
      return {
        kehadiran_id: d.kehadiran_id || generateId('HDR'),
        peserta_id: s.peserta_id,
        rombel_id: selectedRombel,
        semester: sem,
        tahun_pelajaran: tp,
        sakit: d.sakit || '0',
        izin: d.izin || '0',
        tanpa_keterangan: d.tanpa_keterangan || '0',
      };
    });

    requestConfirm({
      title: 'Simpan Rekap Kehadiran?',
      message: `Simpan data ketidakhadiran (Sakit, Izin, Tanpa Keterangan) untuk ${records.length} peserta didik?`,
      confirmLabel: 'Simpan Kehadiran',
      onConfirm: async () => {
        await saveBatchRows(
          'KEHADIRAN',
          'kehadiran_id',
          records as unknown as Array<Record<string, unknown>>,
          `Input kehadiran ${records.length} peserta didik`
        );
        notify('success', 'Data kehadiran tersimpan');
      },
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Rekap Kehadiran Peserta Didik</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            TP {tp} · Semester {sem}
          </p>
        </div>
        <select
          value={selectedRombel}
          onChange={(e) => setSelectedRombel(e.target.value)}
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          {rombelList.map((r) => (
            <option key={r.rombel_id} value={r.rombel_id}>
              {r.nama_rombel}
            </option>
          ))}
        </select>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Belum ada peserta didik di rombel terpilih"
          description="Pilih rombongan belajar yang memiliki peserta didik aktif."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Nama Peserta Didik</th>
                  <th className="py-2.5 pr-4 font-semibold w-32">Sakit (Hari)</th>
                  <th className="py-2.5 pr-4 font-semibold w-32">Izin (Hari)</th>
                  <th className="py-2.5 font-semibold w-40">Tanpa Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => {
                  const row = draft[s.peserta_id] || {
                    sakit: '0',
                    izin: '0',
                    tanpa_keterangan: '0',
                  };
                  return (
                    <tr key={s.peserta_id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{s.nama_lengkap}</td>
                      <td className="py-2.5 pr-4">
                        <input
                          type="number"
                          min={0}
                          value={row.sakit}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              [s.peserta_id]: { ...row, sakit: e.target.value },
                            }))
                          }
                          className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </td>
                      <td className="py-2.5 pr-4">
                        <input
                          type="number"
                          min={0}
                          value={row.izin}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              [s.peserta_id]: { ...row, izin: e.target.value },
                            }))
                          }
                          className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </td>
                      <td className="py-2.5">
                        <input
                          type="number"
                          min={0}
                          value={row.tanpa_keterangan}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              [s.peserta_id]: { ...row, tanpa_keterangan: e.target.value },
                            }))
                          }
                          className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-200">
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSave}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2"
            >
              <Save className="w-4 h-4" />
              Simpan Kehadiran
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const CatatanPerkembanganView: React.FC = () => {
  const {
    db,
    activeTahun,
    session,
    saveRow,
    saveBatchRows,
    removeRow,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';

  const [selectedRombel, setSelectedRombel] = useState(db.rombel[0]?.rombel_id || '');
  const [catatanDraft, setCatatanDraft] = useState<
    Record<string, { catatan: string; catatan_id?: string }>
  >({});

  // Kokurikuler program state
  const [newKegiatan, setNewKegiatan] = useState('');
  const [newDeskripsiKeg, setNewDeskripsiKeg] = useState('');
  const [selectedKegiatanId, setSelectedKegiatanId] = useState('');
  const [kokuDraft, setKokuDraft] = useState<
    Record<string, { capaian: string; deskripsi: string; id?: string }>
  >({});

  const students = useMemo(
    () => db.pesertaDidik.filter((s) => s.rombel_id === selectedRombel && s.status === 'Aktif'),
    [db.pesertaDidik, selectedRombel]
  );

  const rombelKokurikuler = useMemo(
    () =>
      db.kokurikuler.filter(
        (k) =>
          k.rombel_id === selectedRombel &&
          k.tahun_pelajaran === tp &&
          k.semester === sem
      ),
    [db.kokurikuler, selectedRombel, tp, sem]
  );

  useEffect(() => {
    const next: Record<string, { catatan: string; catatan_id?: string }> = {};
    students.forEach((s) => {
      const c = db.catatanWali.find(
        (item) =>
          item.peserta_id === s.peserta_id &&
          item.tahun_pelajaran === tp &&
          item.semester === sem
      );
      next[s.peserta_id] = { catatan: c?.catatan || '', catatan_id: c?.catatan_id };
    });
    setCatatanDraft(next);
  }, [students, db.catatanWali, tp, sem]);

  useEffect(() => {
    if (!selectedKegiatanId && rombelKokurikuler[0]) {
      setSelectedKegiatanId(rombelKokurikuler[0].kegiatan_id);
    }
  }, [rombelKokurikuler, selectedKegiatanId]);

  useEffect(() => {
    const next: Record<string, { capaian: string; deskripsi: string; id?: string }> = {};
    students.forEach((s) => {
      const n = db.nilaiKokurikuler.find(
        (item) => item.kegiatan_id === selectedKegiatanId && item.peserta_id === s.peserta_id
      );
      next[s.peserta_id] = {
        capaian: n?.capaian || 'Berkembang Sesuai Harapan',
        deskripsi: n?.deskripsi || '',
        id: n?.id,
      };
    });
    setKokuDraft(next);
  }, [students, db.nilaiKokurikuler, selectedKegiatanId]);

  const handleSaveCatatan = () => {
    const waliId = session?.user.linked_entity_id || session?.user.user_id || '';
    const records: CatatanWali[] = students
      .filter((s) => catatanDraft[s.peserta_id]?.catatan.trim())
      .map((s) => ({
        catatan_id: catatanDraft[s.peserta_id]?.catatan_id || generateId('CTW'),
        peserta_id: s.peserta_id,
        wali_kelas_id: waliId,
        catatan: catatanDraft[s.peserta_id].catatan.trim(),
        semester: sem,
        tahun_pelajaran: tp,
      }));

    if (records.length === 0) {
      notify('info', 'Belum ada catatan wali kelas yang diisi');
      return;
    }

    requestConfirm({
      title: 'Simpan Catatan Perkembangan & Wali Kelas?',
      message: `Simpan ${records.length} catatan wali kelas ke Google Sheets?`,
      confirmLabel: 'Simpan Catatan',
      onConfirm: async () => {
        await saveBatchRows(
          'CATATAN_WALI',
          'catatan_id',
          records as unknown as Array<Record<string, unknown>>,
          `Menyimpan ${records.length} catatan wali kelas`
        );
        notify('success', 'Catatan wali kelas tersimpan');
      },
    });
  };

  const handleAddKegiatan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKegiatan.trim() || !selectedRombel) return;
    const keg: Kokurikuler = {
      kegiatan_id: generateId('KOK'),
      nama_kegiatan: newKegiatan.trim(),
      deskripsi: newDeskripsiKeg.trim(),
      rombel_id: selectedRombel,
      semester: sem,
      tahun_pelajaran: tp,
    };
    await saveRow(
      'KOKURIKULER',
      'kegiatan_id',
      keg as unknown as Record<string, unknown>,
      `Menambah kegiatan kokurikuler ${keg.nama_kegiatan}`
    );
    setNewKegiatan('');
    setNewDeskripsiKeg('');
    setSelectedKegiatanId(keg.kegiatan_id);
    notify('success', 'Kegiatan kokurikuler ditambahkan');
  };

  const handleSaveNilaiKoku = () => {
    if (!selectedKegiatanId) return;
    const records: NilaiKokurikuler[] = students.map((s) => {
      const d = kokuDraft[s.peserta_id] || {
        capaian: 'Berkembang Sesuai Harapan',
        deskripsi: '',
      };
      return {
        id: d.id || generateId('NKOK'),
        kegiatan_id: selectedKegiatanId,
        peserta_id: s.peserta_id,
        capaian: d.capaian,
        deskripsi: d.deskripsi,
      };
    });

    requestConfirm({
      title: 'Simpan Capaian Kokurikuler / Projek?',
      message: `Simpan penilaian kokurikuler untuk ${records.length} peserta didik?`,
      confirmLabel: 'Simpan Capaian',
      onConfirm: async () => {
        await saveBatchRows(
          'NILAI_KOKURIKULER',
          'id',
          records as unknown as Array<Record<string, unknown>>,
          'Menyimpan capaian kokurikuler peserta didik'
        );
        notify('success', 'Capaian kokurikuler tersimpan');
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Catatan Wali Kelas */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Catatan Perkembangan & Catatan Wali Kelas
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deskripsi sikap, karakter, motivasi belajar, serta pesan pembinaan pada halaman 2 rapor.
            </p>
          </div>
          <select
            value={selectedRombel}
            onChange={(e) => setSelectedRombel(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {db.rombel.map((r) => (
              <option key={r.rombel_id} value={r.rombel_id}>
                {r.nama_rombel}
              </option>
            ))}
          </select>
        </div>

        {students.length === 0 ? (
          <EmptyState
            title="Belum ada peserta didik pada rombel ini"
            description="Pilih rombongan belajar yang memiliki peserta didik aktif."
          />
        ) : (
          <>
            <div className="space-y-3">
              {students.map((s) => (
                <div
                  key={s.peserta_id}
                  className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1.5"
                >
                  <p className="text-sm font-semibold text-slate-900">{s.nama_lengkap}</p>
                  <textarea
                    rows={2}
                    value={catatanDraft[s.peserta_id]?.catatan || ''}
                    onChange={(e) =>
                      setCatatanDraft((prev) => ({
                        ...prev,
                        [s.peserta_id]: {
                          ...prev[s.peserta_id],
                          catatan: e.target.value,
                        },
                      }))
                    }
                    placeholder="Tuliskan catatan perkembangan sikap, keaktifan, dan saran pembinaan..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSaveCatatan}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Simpan Catatan Wali Kelas
              </button>
            </div>
          </>
        )}
      </section>

      {/* Projek & Kokurikuler */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Kegiatan Kokurikuler & Projek</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola tema kegiatan kokurikuler / penguatan karakter serta capaian tiap peserta didik.
          </p>
        </div>

        <form onSubmit={handleAddKegiatan} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={newKegiatan}
            onChange={(e) => setNewKegiatan(e.target.value)}
            placeholder="Nama kegiatan / tema projek"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={newDeskripsiKeg}
            onChange={(e) => setNewDeskripsiKeg(e.target.value)}
            placeholder="Deskripsi singkat kegiatan"
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <button
            type="submit"
            disabled={isSyncing}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Kegiatan
          </button>
        </form>

        {rombelKokurikuler.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-slate-700">Pilih Kegiatan:</label>
                <select
                  value={selectedKegiatanId}
                  onChange={(e) => setSelectedKegiatanId(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {rombelKokurikuler.map((k) => (
                    <option key={k.kegiatan_id} value={k.kegiatan_id}>
                      {k.nama_kegiatan}
                    </option>
                  ))}
                </select>
              </div>
              {selectedKegiatanId && (
                <button
                  type="button"
                  onClick={() =>
                    requestConfirm({
                      title: 'Hapus Kegiatan Kokurikuler?',
                      message: 'Hapus kegiatan kokurikuler terpilih dari Google Sheets?',
                      confirmLabel: 'Hapus',
                      danger: true,
                      onConfirm: async () => {
                        await removeRow('KOKURIKULER', 'kegiatan_id', selectedKegiatanId);
                        setSelectedKegiatanId('');
                      },
                    })
                  }
                  className="text-xs text-red-600 hover:text-red-700 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Kegiatan
                </button>
              )}
            </div>

            {selectedKegiatanId && students.length > 0 && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2 pr-4 font-semibold">Peserta Didik</th>
                        <th className="py-2 pr-4 font-semibold w-56">Predikat Capaian</th>
                        <th className="py-2 font-semibold">Deskripsi Perkembangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {students.map((s) => {
                        const row = kokuDraft[s.peserta_id] || {
                          capaian: 'Berkembang Sesuai Harapan',
                          deskripsi: '',
                        };
                        return (
                          <tr key={s.peserta_id}>
                            <td className="py-2.5 pr-4 font-medium text-slate-900">
                              {s.nama_lengkap}
                            </td>
                            <td className="py-2.5 pr-4">
                              <select
                                value={row.capaian}
                                onChange={(e) =>
                                  setKokuDraft((p) => ({
                                    ...p,
                                    [s.peserta_id]: { ...row, capaian: e.target.value },
                                  }))
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                              >
                                <option value="Mulai Berkembang">Mulai Berkembang</option>
                                <option value="Sedang Berkembang">Sedang Berkembang</option>
                                <option value="Berkembang Sesuai Harapan">
                                  Berkembang Sesuai Harapan
                                </option>
                                <option value="Sangat Berkembang">Sangat Berkembang</option>
                              </select>
                            </td>
                            <td className="py-2.5">
                              <input
                                type="text"
                                value={row.deskripsi}
                                onChange={(e) =>
                                  setKokuDraft((p) => ({
                                    ...p,
                                    [s.peserta_id]: { ...row, deskripsi: e.target.value },
                                  }))
                                }
                                placeholder="Catatan capaian projek..."
                                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={handleSaveNilaiKoku}
                    className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2"
                  >
                    <Save className="w-4 h-4" />
                    Simpan Nilai Kokurikuler
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
