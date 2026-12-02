import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  FileUp,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { exportObjectsToXlsx, readSpreadsheetRows } from '../../utils/excelHelper';
import { useErapor } from '../../context/EraporContext';
import { JenisAsesmen, Penilaian, RekapNilai } from '../../types/erapor';
import {
  computeFinalScore,
  generateCompetencyDescription,
  generateId,
} from '../../utils/crypto';
import { EmptyState } from '../common/UIPrimitives';

const JENIS_ASESMEN_LIST: JenisAsesmen[] = [
  'Formatif',
  'Sumatif',
  'Penilaian Praktik',
  'Penugasan',
  'Projek/Kokurikuler',
];

export const InputNilaiView: React.FC = () => {
  const {
    db,
    activeTahun,
    session,
    saveBatchRows,
    removeRow,
    getFormulaForMapel,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const [selectedTahun, setSelectedTahun] = useState(activeTahun?.tahun_pelajaran || '2026/2027');
  const [selectedSemester, setSelectedSemester] = useState(activeTahun?.semester || 'Ganjil');
  const [selectedRombel, setSelectedRombel] = useState(db.rombel[0]?.rombel_id || '');
  const [selectedMapel, setSelectedMapel] = useState(db.mataPelajaran[0]?.mapel_id || '');
  const [selectedTp, setSelectedTp] = useState('');
  const [selectedJenis, setSelectedJenis] = useState<JenisAsesmen>('Formatif');
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);

  const [draftScores, setDraftScores] = useState<Record<string, { nilai: string; deskripsi: string; penilaian_id?: string }>>({});

  // Scope rombel/mapel for Tutor
  const allowedAssignments = useMemo(() => {
    if (session?.user.role !== 'Tutor/Pendidik') return null;
    return db.penugasanTutor.filter((p) => p.tutor_id === session.user.linked_entity_id);
  }, [session, db.penugasanTutor]);

  const availableRombels = useMemo(() => {
    if (!allowedAssignments || allowedAssignments.length === 0) return db.rombel;
    const ids = new Set(allowedAssignments.map((a) => a.rombel_id));
    return db.rombel.filter((r) => ids.has(r.rombel_id));
  }, [db.rombel, allowedAssignments]);

  const availableMapels = useMemo(() => {
    if (!allowedAssignments || allowedAssignments.length === 0) {
      return db.mataPelajaran.filter((m) => m.status === 'Aktif');
    }
    const ids = new Set(
      allowedAssignments
        .filter((a) => !selectedRombel || a.rombel_id === selectedRombel)
        .map((a) => a.mapel_id)
    );
    return db.mataPelajaran.filter((m) => ids.has(m.mapel_id));
  }, [db.mataPelajaran, allowedAssignments, selectedRombel]);

  const availableTps = useMemo(() => {
    return db.kurikulum.filter((k) => !selectedMapel || k.mapel_id === selectedMapel);
  }, [db.kurikulum, selectedMapel]);

  const studentsInRombel = useMemo(() => {
    return db.pesertaDidik.filter(
      (s) => s.rombel_id === selectedRombel && s.status === 'Aktif'
    );
  }, [db.pesertaDidik, selectedRombel]);

  useEffect(() => {
    if (!selectedRombel && availableRombels[0]) setSelectedRombel(availableRombels[0].rombel_id);
  }, [availableRombels, selectedRombel]);

  useEffect(() => {
    if (!selectedMapel && availableMapels[0]) setSelectedMapel(availableMapels[0].mapel_id);
  }, [availableMapels, selectedMapel]);

  // Populate existing assessment entries matching current filter
  useEffect(() => {
    const next: Record<string, { nilai: string; deskripsi: string; penilaian_id?: string }> = {};
    studentsInRombel.forEach((s) => {
      const existing = db.penilaian.find(
        (p) =>
          p.peserta_id === s.peserta_id &&
          p.rombel_id === selectedRombel &&
          p.mapel_id === selectedMapel &&
          p.jenis_asesmen === selectedJenis &&
          p.tujuan_pembelajaran_id === selectedTp &&
          p.tahun_pelajaran === selectedTahun &&
          p.semester === selectedSemester
      );
      next[s.peserta_id] = {
        nilai: existing?.nilai || '',
        deskripsi: existing?.deskripsi || '',
        penilaian_id: existing?.penilaian_id,
      };
    });
    setDraftScores(next);
  }, [
    studentsInRombel,
    db.penilaian,
    selectedRombel,
    selectedMapel,
    selectedJenis,
    selectedTp,
    selectedTahun,
    selectedSemester,
  ]);

  const handleSaveScores = async () => {
    if (!selectedRombel || !selectedMapel) {
      notify('error', 'Pilih rombel dan mata pelajaran');
      return;
    }

    const tutorId = session?.user.linked_entity_id || session?.user.user_id || '';
    const records: Penilaian[] = [];

    for (const s of studentsInRombel) {
      const draft = draftScores[s.peserta_id];
      if (!draft || draft.nilai === '') continue;
      const num = Number(draft.nilai);
      if (isNaN(num) || num < 0 || num > 100) {
        notify('error', 'Nilai tidak valid', `Nilai ${s.nama_lengkap} harus antara 0 hingga 100.`);
        return;
      }
      records.push({
        penilaian_id: draft.penilaian_id || generateId('PNL'),
        peserta_id: s.peserta_id,
        mapel_id: selectedMapel,
        rombel_id: selectedRombel,
        tutor_id: tutorId,
        tujuan_pembelajaran_id: selectedTp,
        jenis_asesmen: selectedJenis,
        tanggal,
        nilai: String(num),
        deskripsi: draft.deskripsi,
        semester: selectedSemester,
        tahun_pelajaran: selectedTahun,
      });
    }

    if (records.length === 0) {
      notify('info', 'Belum ada nilai yang diisi');
      return;
    }

    requestConfirm({
      title: `Simpan ${records.length} Nilai Asesmen?`,
      message: `Menyimpan nilai ${selectedJenis} ke Google Sheets dan memperbarui rekap nilai akhir otomatis?`,
      confirmLabel: 'Simpan & Hitung Rekap',
      onConfirm: async () => {
        await saveBatchRows(
          'PENILAIAN',
          'penilaian_id',
          records as unknown as Array<Record<string, unknown>>,
          `Input ${records.length} nilai ${selectedJenis}`
        );

        // Also recompute REKAP_NILAI for affected students
        const formula = getFormulaForMapel(selectedMapel);
        const mapelTps = db.kurikulum.filter((k) => k.mapel_id === selectedMapel);
        const rekapRecords: RekapNilai[] = [];

        for (const s of studentsInRombel) {
          // Combine existing assessments + newly saved ones
          const otherAssessments = db.penilaian.filter(
            (p) =>
              p.peserta_id === s.peserta_id &&
              p.mapel_id === selectedMapel &&
              p.rombel_id === selectedRombel &&
              p.tahun_pelajaran === selectedTahun &&
              p.semester === selectedSemester &&
              !records.some((r) => r.penilaian_id === p.penilaian_id)
          );
          const merged = [
            ...otherAssessments,
            ...records.filter((r) => r.peserta_id === s.peserta_id),
          ];
          const finalScore = computeFinalScore(merged, formula);
          if (finalScore === null) continue;

          const existingRekap = db.rekapNilai.find(
            (rk) =>
              rk.peserta_id === s.peserta_id &&
              rk.mapel_id === selectedMapel &&
              rk.rombel_id === selectedRombel &&
              rk.tahun_pelajaran === selectedTahun &&
              rk.semester === selectedSemester
          );

          const autoDesc = generateCompetencyDescription(
            s.nama_lengkap,
            merged,
            mapelTps,
            formula.kktp_minimum
          );

          rekapRecords.push({
            rekap_id: existingRekap?.rekap_id || generateId('RKP'),
            peserta_id: s.peserta_id,
            mapel_id: selectedMapel,
            rombel_id: selectedRombel,
            nilai_akhir: String(finalScore),
            deskripsi_capaian: existingRekap?.deskripsi_capaian || autoDesc,
            semester: selectedSemester,
            tahun_pelajaran: selectedTahun,
          });
        }

        if (rekapRecords.length > 0) {
          await saveBatchRows(
            'REKAP_NILAI',
            'rekap_id',
            rekapRecords as unknown as Array<Record<string, unknown>>,
            'Pembaruan otomatis rekap nilai akhir'
          );
        }

        notify('success', 'Nilai asesmen & rekap berhasil disimpan');
      },
    });
  };

  const handleDeleteAssessment = (penilaianId: string, namaSiswa: string) => {
    requestConfirm({
      title: 'Hapus Nilai Asesmen?',
      message: `Hapus entri nilai ${selectedJenis} milik ${namaSiswa} dari Google Sheets?`,
      confirmLabel: 'Hapus Nilai',
      danger: true,
      onConfirm: async () => {
        await removeRow(
          'PENILAIAN',
          'penilaian_id',
          penilaianId,
          `Menghapus nilai ${selectedJenis} (${namaSiswa})`
        );
        notify('success', 'Entri nilai dihapus');
      },
    });
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rows = await readSpreadsheetRows(file);
      const updated = { ...draftScores };
      let matchedCount = 0;

      rows.forEach((row) => {
        const nisn = String(row.nisn || row.NISN || '').trim();
        const nama = String(row.nama_lengkap || row.Nama || '').trim().toLowerCase();
        const nilaiVal = String(row.nilai || row.Nilai || '').trim();
        const catatanVal = String(row.deskripsi || row.Catatan || '').trim();
        const student = studentsInRombel.find(
          (s) =>
            (nisn && s.nisn === nisn) ||
            (nama && s.nama_lengkap.toLowerCase() === nama)
        );
        if (student && nilaiVal !== '') {
          updated[student.peserta_id] = {
            ...updated[student.peserta_id],
            nilai: nilaiVal,
            deskripsi: catatanVal || updated[student.peserta_id]?.deskripsi || '',
          };
          matchedCount += 1;
        }
      });

      setDraftScores(updated);
      notify('success', `${matchedCount} baris nilai dimuat ke tabel`, 'Klik Simpan untuk menulis ke Google Sheets.');
    } catch {
      notify('error', 'Gagal membaca berkas Excel/CSV');
    }
  };

  const handleExportExcel = async () => {
    const rows = studentsInRombel.map((s, idx) => ({
      no: idx + 1,
      nis: s.nis,
      nisn: s.nisn,
      nama_lengkap: s.nama_lengkap,
      jenis_asesmen: selectedJenis,
      nilai: draftScores[s.peserta_id]?.nilai || '',
      deskripsi: draftScores[s.peserta_id]?.deskripsi || '',
    }));
    await exportObjectsToXlsx(rows, 'Input_Nilai', `Nilai_${selectedJenis}_${selectedSemester}.xlsx`);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Input Nilai Asesmen Kurikulum Merdeka</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Penilaian formatif, sumatif, praktik, penugasan, serta projek kokurikuler secara massal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor Excel
          </button>
          <label className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
            <FileUp className="w-3.5 h-3.5" />
            Impor Excel/CSV
            <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={handleImportExcel} />
          </label>
        </div>
      </div>

      {/* Filter Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Tahun Pelajaran</label>
          <select
            value={selectedTahun}
            onChange={(e) => setSelectedTahun(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {db.tahunPelajaran.map((t) => (
              <option key={t.tahun_id} value={t.tahun_pelajaran}>
                {t.tahun_pelajaran}
              </option>
            ))}
            {db.tahunPelajaran.length === 0 && <option value="2026/2027">2026/2027</option>}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Semester</label>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(e.target.value as 'Ganjil' | 'Genap')}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Rombongan Belajar</label>
          <select
            value={selectedRombel}
            onChange={(e) => setSelectedRombel(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Pilih Rombel --</option>
            {availableRombels.map((r) => (
              <option key={r.rombel_id} value={r.rombel_id}>
                {r.nama_rombel} ({r.fase})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
          <select
            value={selectedMapel}
            onChange={(e) => {
              setSelectedMapel(e.target.value);
              setSelectedTp('');
            }}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Pilih Mata Pelajaran --</option>
            {availableMapels.map((m) => (
              <option key={m.mapel_id} value={m.mapel_id}>
                {m.nama_mapel}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Tujuan Pembelajaran (TP)
          </label>
          <select
            value={selectedTp}
            onChange={(e) => setSelectedTp(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">-- Umum / Semua TP --</option>
            {availableTps.map((tp) => (
              <option key={tp.kurikulum_id} value={tp.kurikulum_id}>
                {tp.elemen}: {tp.tujuan_pembelajaran.slice(0, 55)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Jenis Asesmen</label>
            <select
              value={selectedJenis}
              onChange={(e) => setSelectedJenis(e.target.value as JenisAsesmen)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {JENIS_ASESMEN_LIST.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>
      </div>

      {studentsInRombel.length === 0 ? (
        <EmptyState
          title="Belum ada peserta didik di rombel terpilih"
          description="Pilih rombongan belajar yang memiliki peserta didik aktif atau tambahkan data peserta didik terlebih dahulu."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-3 font-semibold w-10">No</th>
                  <th className="py-2.5 pr-4 font-semibold">NIS / NISN</th>
                  <th className="py-2.5 pr-4 font-semibold">Nama Peserta Didik</th>
                  <th className="py-2.5 pr-4 font-semibold w-32">Nilai (0–100)</th>
                  <th className="py-2.5 pr-4 font-semibold">Catatan Asesmen</th>
                  <th className="py-2.5 text-right font-semibold w-16">Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentsInRombel.map((s, idx) => {
                  const draft = draftScores[s.peserta_id] || { nilai: '', deskripsi: '' };
                  return (
                    <tr key={s.peserta_id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                        {s.nis || s.nisn || '-'}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{s.nama_lengkap}</td>
                      <td className="py-2.5 pr-4">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={draft.nilai}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [s.peserta_id]: { ...draft, nilai: e.target.value },
                            }))
                          }
                          placeholder="0-100"
                          className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                        />
                      </td>
                      <td className="py-2.5 pr-4">
                        <input
                          type="text"
                          value={draft.deskripsi}
                          onChange={(e) =>
                            setDraftScores((prev) => ({
                              ...prev,
                              [s.peserta_id]: { ...draft, deskripsi: e.target.value },
                            }))
                          }
                          placeholder="Opsional: catatan perkembangan TP"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                        />
                      </td>
                      <td className="py-2.5 text-right">
                        {draft.penilaian_id && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAssessment(draft.penilaian_id!, s.nama_lengkap)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                            title="Hapus nilai tersimpan"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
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
              onClick={handleSaveScores}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {isSyncing ? 'Menyimpan...' : 'Simpan Nilai & Hitung Rekap'}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const RekapNilaiView: React.FC = () => {
  const {
    db,
    activeTahun,
    getFormulaForMapel,
    saveBatchRows,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const [selectedRombel, setSelectedRombel] = useState(db.rombel[0]?.rombel_id || '');
  const [selectedMapel, setSelectedMapel] = useState(db.mataPelajaran[0]?.mapel_id || '');
  const [editedDescs, setEditedDescs] = useState<Record<string, string>>({});
  const [editedScores, setEditedScores] = useState<Record<string, string>>({});

  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';
  const formula = getFormulaForMapel(selectedMapel);

  const students = useMemo(
    () => db.pesertaDidik.filter((s) => s.rombel_id === selectedRombel && s.status === 'Aktif'),
    [db.pesertaDidik, selectedRombel]
  );

  const mapelTps = useMemo(
    () => db.kurikulum.filter((k) => k.mapel_id === selectedMapel),
    [db.kurikulum, selectedMapel]
  );

  useEffect(() => {
    const nextDesc: Record<string, string> = {};
    const nextScore: Record<string, string> = {};
    students.forEach((s) => {
      const rk = db.rekapNilai.find(
        (r) =>
          r.peserta_id === s.peserta_id &&
          r.mapel_id === selectedMapel &&
          r.rombel_id === selectedRombel &&
          r.tahun_pelajaran === tp &&
          r.semester === sem
      );
      nextDesc[s.peserta_id] = rk?.deskripsi_capaian || '';
      nextScore[s.peserta_id] = rk?.nilai_akhir || '';
    });
    setEditedDescs(nextDesc);
    setEditedScores(nextScore);
  }, [students, db.rekapNilai, selectedMapel, selectedRombel, tp, sem]);

  const handleAutoGenerateAll = () => {
    const nextDesc: Record<string, string> = { ...editedDescs };
    const nextScore: Record<string, string> = { ...editedScores };
    let count = 0;

    students.forEach((s) => {
      const assessments = db.penilaian.filter(
        (p) =>
          p.peserta_id === s.peserta_id &&
          p.mapel_id === selectedMapel &&
          p.rombel_id === selectedRombel &&
          p.tahun_pelajaran === tp &&
          p.semester === sem
      );
      const calc = computeFinalScore(assessments, formula);
      if (calc !== null) {
        nextScore[s.peserta_id] = String(calc);
        nextDesc[s.peserta_id] = generateCompetencyDescription(
          s.nama_lengkap,
          assessments,
          mapelTps,
          formula.kktp_minimum
        );
        count += 1;
      }
    });

    setEditedScores(nextScore);
    setEditedDescs(nextDesc);
    notify(
      'info',
      `Kalkulasi otomatis selesai (${count} siswa)`,
      'Silakan tinjau atau sunting deskripsi sebelum menyimpan ke Google Sheets.'
    );
  };

  const handleSaveRekap = () => {
    const records: RekapNilai[] = [];
    students.forEach((s) => {
      const score = editedScores[s.peserta_id];
      const desc = editedDescs[s.peserta_id];
      if (!score && !desc) return;
      const existing = db.rekapNilai.find(
        (r) =>
          r.peserta_id === s.peserta_id &&
          r.mapel_id === selectedMapel &&
          r.rombel_id === selectedRombel &&
          r.tahun_pelajaran === tp &&
          r.semester === sem
      );
      records.push({
        rekap_id: existing?.rekap_id || generateId('RKP'),
        peserta_id: s.peserta_id,
        mapel_id: selectedMapel,
        rombel_id: selectedRombel,
        nilai_akhir: score || '',
        deskripsi_capaian: desc || '',
        semester: sem,
        tahun_pelajaran: tp,
      });
    });

    if (records.length === 0) {
      notify('info', 'Tidak ada rekap nilai untuk disimpan');
      return;
    }

    requestConfirm({
      title: 'Simpan Rekap Nilai & Deskripsi Rapor?',
      message: `Simpan ${records.length} data nilai akhir dan deskripsi capaian kompetensi ke Google Sheets?`,
      confirmLabel: 'Simpan Rekap',
      onConfirm: async () => {
        await saveBatchRows(
          'REKAP_NILAI',
          'rekap_id',
          records as unknown as Array<Record<string, unknown>>,
          `Menyimpan rekap nilai ${records.length} peserta didik`
        );
        notify('success', 'Rekap nilai & deskripsi rapor tersimpan');
      },
    });
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Rekapitulasi Nilai & Deskripsi Capaian Kompetensi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Formula aktif: {formula.metode === 'average' ? 'Rata-rata langsung' : `Bobot F:${formula.bobot_formatif}% S:${formula.bobot_sumatif}% P:${formula.bobot_praktik}% T:${formula.bobot_penugasan}%`} · KKTP Minimum {formula.kktp_minimum}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoGenerateAll}
            className="px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Hitung & Susun Deskripsi Otomatis
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={handleSaveRekap}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
          >
            <Calculator className="w-3.5 h-3.5" />
            Simpan Rekap ke Sheets
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Rombongan Belajar</label>
          <select
            value={selectedRombel}
            onChange={(e) => setSelectedRombel(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {db.rombel.map((r) => (
              <option key={r.rombel_id} value={r.rombel_id}>
                {r.nama_rombel}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Mata Pelajaran</label>
          <select
            value={selectedMapel}
            onChange={(e) => setSelectedMapel(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {db.mataPelajaran.map((m) => (
              <option key={m.mapel_id} value={m.mapel_id}>
                {m.nama_mapel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {students.length === 0 ? (
        <EmptyState
          title="Tidak ada peserta didik pada rombel ini"
          description="Pilih rombongan belajar lain untuk melihat atau menghitung rekap nilai."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Peserta Didik</th>
                <th className="py-2.5 pr-4 font-semibold w-28">Nilai Akhir</th>
                <th className="py-2.5 font-semibold">Deskripsi Capaian Kompetensi (Dapat Disunting)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.peserta_id} className="align-top">
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{s.nama_lengkap}</p>
                    <p className="text-xs font-mono text-slate-500">NISN: {s.nisn || '-'}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={editedScores[s.peserta_id] || ''}
                      onChange={(e) =>
                        setEditedScores((prev) => ({ ...prev, [s.peserta_id]: e.target.value }))
                      }
                      className="w-24 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                    />
                  </td>
                  <td className="py-3">
                    <textarea
                      rows={2}
                      value={editedDescs[s.peserta_id] || ''}
                      onChange={(e) =>
                        setEditedDescs((prev) => ({ ...prev, [s.peserta_id]: e.target.value }))
                      }
                      placeholder="Deskripsi capaian positif dan kompetensi yang perlu ditingkatkan berdasarkan data penilaian..."
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg leading-relaxed"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
