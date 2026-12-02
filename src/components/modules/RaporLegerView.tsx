import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { exportObjectsToXlsx } from '../../utils/excelHelper';
import { useErapor } from '../../context/EraporContext';
import { RaporRecord } from '../../types/erapor';
import { generateId } from '../../utils/crypto';
import { generateLegerPdfBlob, generateRaporPdfBlob } from '../../utils/raporPdf';
import { fetchDriveFileBlob } from '../../services/googleDrive';
import { getAccessToken } from '../../services/googleAuth';
import { DriveImage, EmptyState } from '../common/UIPrimitives';

export const ERaporView: React.FC<{ printModeOnly?: boolean }> = ({ printModeOnly = false }) => {
  const {
    db,
    identitas,
    activeTahun,
    session,
    printConfig,
    saveRow,
    uploadDriveAsset,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';

  const isStudent = session?.user.role === 'Peserta Didik';
  const canValidateHead =
    session?.user.role === 'Super Administrator' ||
    session?.user.role === 'Kepala Satuan Pendidikan';
  const canValidateWali =
    canValidateHead ||
    session?.user.role === 'Administrator' ||
    session?.user.role === 'Wali Kelas';

  const visibleStudents = useMemo(() => {
    if (isStudent) {
      return db.pesertaDidik.filter(
        (p) =>
          p.peserta_id === session?.user.linked_entity_id ||
          p.nama_lengkap.toLowerCase() === session?.user.nama.toLowerCase()
      );
    }
    if (session?.user.role === 'Wali Kelas') {
      const waliRombelIds = new Set(
        db.rombel
          .filter(
            (r) =>
              r.wali_kelas_id === session.user.linked_entity_id ||
              r.wali_kelas_id === session.user.user_id
          )
          .map((r) => r.rombel_id)
      );
      return db.pesertaDidik.filter((s) => waliRombelIds.has(s.rombel_id) && s.status === 'Aktif');
    }
    return db.pesertaDidik.filter((s) => s.status === 'Aktif');
  }, [db.pesertaDidik, db.rombel, isStudent, session]);

  const [selectedRombel, setSelectedRombel] = useState(db.rombel[0]?.rombel_id || '');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const filteredStudents = useMemo(() => {
    if (isStudent || !selectedRombel) return visibleStudents;
    return visibleStudents.filter((s) => s.rombel_id === selectedRombel);
  }, [visibleStudents, isStudent, selectedRombel]);

  const activeStudent = useMemo(() => {
    return (
      filteredStudents.find((s) => s.peserta_id === selectedStudentId) ||
      filteredStudents[0] ||
      null
    );
  }, [filteredStudents, selectedStudentId]);

  const activeRombel = useMemo(
    () => db.rombel.find((r) => r.rombel_id === activeStudent?.rombel_id),
    [db.rombel, activeStudent]
  );

  const waliKelas = useMemo(
    () => db.tutor.find((t) => t.tutor_id === activeRombel?.wali_kelas_id),
    [db.tutor, activeRombel]
  );

  const activeRapor = useMemo(() => {
    if (!activeStudent) return undefined;
    return db.rapor.find(
      (r) =>
        r.peserta_id === activeStudent.peserta_id &&
        r.tahun_pelajaran === tp &&
        r.semester === sem
    );
  }, [db.rapor, activeStudent, tp, sem]);

  const studentRekaps = useMemo(() => {
    if (!activeStudent) return [];
    return db.rekapNilai.filter(
      (rk) =>
        rk.peserta_id === activeStudent.peserta_id &&
        rk.tahun_pelajaran === tp &&
        rk.semester === sem
    );
  }, [db.rekapNilai, activeStudent, tp, sem]);

  const studentKehadiran = useMemo(() => {
    if (!activeStudent) return undefined;
    return db.kehadiran.find(
      (k) =>
        k.peserta_id === activeStudent.peserta_id &&
        k.tahun_pelajaran === tp &&
        k.semester === sem
    );
  }, [db.kehadiran, activeStudent, tp, sem]);

  const studentCatatan = useMemo(() => {
    if (!activeStudent) return undefined;
    return db.catatanWali.find(
      (c) =>
        c.peserta_id === activeStudent.peserta_id &&
        c.tahun_pelajaran === tp &&
        c.semester === sem
    );
  }, [db.catatanWali, activeStudent, tp, sem]);

  const rombelKokurikuler = useMemo(() => {
    if (!activeStudent) return [];
    return db.kokurikuler.filter(
      (k) =>
        k.rombel_id === activeStudent.rombel_id &&
        k.tahun_pelajaran === tp &&
        k.semester === sem
    );
  }, [db.kokurikuler, activeStudent, tp, sem]);

  const studentNilaiKoku = useMemo(() => {
    if (!activeStudent) return [];
    return db.nilaiKokurikuler.filter((n) => n.peserta_id === activeStudent.peserta_id);
  }, [db.nilaiKokurikuler, activeStudent]);

  const handleGenerateAndSavePdf = async (student: typeof activeStudent, uploadToDrive: boolean) => {
    if (!student) return;
    setGeneratingId(student.peserta_id);
    try {
      const rombel = db.rombel.find((r) => r.rombel_id === student.rombel_id);
      const wali = db.tutor.find((t) => t.tutor_id === rombel?.wali_kelas_id);
      const rekaps = db.rekapNilai.filter(
        (rk) =>
          rk.peserta_id === student.peserta_id &&
          rk.tahun_pelajaran === tp &&
          rk.semester === sem
      );
      const hadir = db.kehadiran.find(
        (k) =>
          k.peserta_id === student.peserta_id &&
          k.tahun_pelajaran === tp &&
          k.semester === sem
      );
      const catatan = db.catatanWali.find(
        (c) =>
          c.peserta_id === student.peserta_id &&
          c.tahun_pelajaran === tp &&
          c.semester === sem
      );
      const kokus = db.kokurikuler.filter(
        (k) =>
          k.rombel_id === student.rombel_id &&
          k.tahun_pelajaran === tp &&
          k.semester === sem
      );
      const nilaiKoku = db.nilaiKokurikuler.filter((n) => n.peserta_id === student.peserta_id);

      const pdfBlob = await generateRaporPdfBlob({
        identitas,
        student,
        rombel,
        waliKelas: wali,
        tahunPelajaran: tp,
        semester: sem,
        mapelList: db.mataPelajaran,
        rekapList: rekaps,
        kehadiran: hadir,
        catatanWali: catatan,
        kokurikulerList: kokus,
        nilaiKokurikulerList: nilaiKoku,
        printConfig,
      });

      const fileName = `Rapor_${student.nama_lengkap.replace(/\s+/g, '_')}_${sem}_${tp.replace('/', '-')}.pdf`;

      if (uploadToDrive) {
        const driveId = await uploadDriveAsset('raporPdfId', pdfBlob, fileName, 'application/pdf');
        const existing = db.rapor.find(
          (r) =>
            r.peserta_id === student.peserta_id &&
            r.tahun_pelajaran === tp &&
            r.semester === sem
        );
        const rec: RaporRecord = {
          rapor_id: existing?.rapor_id || generateId('RPR'),
          peserta_id: student.peserta_id,
          rombel_id: student.rombel_id,
          semester: sem,
          tahun_pelajaran: tp,
          status_validasi: existing?.status_validasi || 'Draft',
          tanggal_cetak: new Date().toISOString().split('T')[0],
          file_pdf_id: driveId,
        };
        await saveRow(
          'RAPOR',
          'rapor_id',
          rec as unknown as Record<string, unknown>,
          `Menyimpan PDF Rapor ${student.nama_lengkap} ke Google Drive`
        );
        notify('success', 'PDF Rapor disimpan ke Google Drive', 'Tersimpan di folder 06_RAPOR_PDF.');
      }

      // Trigger local download
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      notify('error', 'Gagal membuat PDF Rapor', err instanceof Error ? err.message : undefined);
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDownloadExistingDrivePdf = async (fileId: string, studentName: string) => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const blob = await fetchDriveFileBlob(token, fileId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rapor_${studentName.replace(/\s+/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      notify('error', 'Gagal mengunduh PDF dari Google Drive');
    }
  };

  const handleChangeValidationStatus = (
    student: typeof activeStudent,
    newStatus: RaporRecord['status_validasi']
  ) => {
    if (!student) return;
    requestConfirm({
      title: `Ubah Status Rapor menjadi "${newStatus}"?`,
      message: `Validasi status rapor milik ${student.nama_lengkap} untuk Semester ${sem} TP ${tp}?`,
      confirmLabel: 'Sahkan Status',
      onConfirm: async () => {
        const existing = db.rapor.find(
          (r) =>
            r.peserta_id === student.peserta_id &&
            r.tahun_pelajaran === tp &&
            r.semester === sem
        );
        const rec: RaporRecord = {
          rapor_id: existing?.rapor_id || generateId('RPR'),
          peserta_id: student.peserta_id,
          rombel_id: student.rombel_id,
          semester: sem,
          tahun_pelajaran: tp,
          status_validasi: newStatus,
          tanggal_cetak: existing?.tanggal_cetak || new Date().toISOString().split('T')[0],
          file_pdf_id: existing?.file_pdf_id || '',
        };
        await saveRow(
          'RAPOR',
          'rapor_id',
          rec as unknown as Record<string, unknown>,
          `Status rapor ${student.nama_lengkap} -> ${newStatus}`
        );
        notify('success', `Status rapor diperbarui: ${newStatus}`);
      },
    });
  };

  if (printModeOnly) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Cetak & Unduh PDF Rapor (Format A4)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Terbitkan berkas PDF A4 siap cetak dan arsipkan ke folder Drive 06_RAPOR_PDF.
            </p>
          </div>
          {!isStudent && (
            <select
              value={selectedRombel}
              onChange={(e) => setSelectedRombel(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Semua Rombel</option>
              {db.rombel.map((r) => (
                <option key={r.rombel_id} value={r.rombel_id}>
                  {r.nama_rombel}
                </option>
              ))}
            </select>
          )}
        </div>

        {filteredStudents.length === 0 ? (
          <EmptyState
            title="Belum ada peserta didik"
            description="Tidak ditemukan peserta didik pada rombel yang dipilih."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Peserta Didik</th>
                  <th className="py-2.5 pr-4 font-semibold">Rombel / Fase</th>
                  <th className="py-2.5 pr-4 font-semibold">Status Validasi</th>
                  <th className="py-2.5 pr-4 font-semibold">Arsip Drive</th>
                  <th className="py-2.5 text-right font-semibold">Aksi PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s) => {
                  const rpr = db.rapor.find(
                    (r) =>
                      r.peserta_id === s.peserta_id &&
                      r.tahun_pelajaran === tp &&
                      r.semester === sem
                  );
                  const rml = db.rombel.find((r) => r.rombel_id === s.rombel_id);
                  const isBusy = generatingId === s.peserta_id;
                  return (
                    <tr key={s.peserta_id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-slate-900">{s.nama_lengkap}</p>
                        <p className="text-xs font-mono text-slate-500">NISN: {s.nisn || '-'}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-700">
                        {rml?.nama_rombel || '-'} · {s.fase}
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium text-slate-800">
                        {rpr?.status_validasi || 'Draft'}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {rpr?.file_pdf_id ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadExistingDrivePdf(rpr.file_pdf_id, s.nama_lengkap)}
                            className="text-blue-700 hover:underline inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Unduh dari Drive
                          </button>
                        ) : (
                          <span className="text-slate-400">Belum diarsipkan</span>
                        )}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleGenerateAndSavePdf(s, !isStudent)}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Printer className="w-3.5 h-3.5" />
                          )}
                          {isStudent ? 'Unduh Rapor PDF' : 'Terbitkan & Unduh PDF'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // E-Rapor Interactive Preview + Validation View
  const sortedMapels = [...db.mataPelajaran]
    .filter((m) => m.status === 'Aktif')
    .sort((a, b) => Number(a.urutan || 99) - Number(b.urutan || 99));
  const rekapMap = new Map(studentRekaps.map((r) => [r.mapel_id, r]));

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          {!isStudent && (
            <select
              value={selectedRombel}
              onChange={(e) => {
                setSelectedRombel(e.target.value);
                setSelectedStudentId('');
              }}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Semua Rombel</option>
              {db.rombel.map((r) => (
                <option key={r.rombel_id} value={r.rombel_id}>
                  {r.nama_rombel}
                </option>
              ))}
            </select>
          )}
          <select
            value={activeStudent?.peserta_id || ''}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white min-w-[220px]"
          >
            {filteredStudents.map((s) => (
              <option key={s.peserta_id} value={s.peserta_id}>
                {s.nama_lengkap} ({s.nisn || s.nis || '-'})
              </option>
            ))}
          </select>
        </div>

        {activeStudent && (
          <div className="flex flex-wrap items-center gap-2">
            {canValidateWali && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => handleChangeValidationStatus(activeStudent, 'Diperiksa Wali')}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />
                Tandai Diperiksa Wali
              </button>
            )}
            {canValidateHead && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => handleChangeValidationStatus(activeStudent, 'Disahkan Kepala')}
                className="px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Sahkan Kepala SKB
              </button>
            )}
            <button
              type="button"
              disabled={generatingId === activeStudent.peserta_id}
              onClick={() => handleGenerateAndSavePdf(activeStudent, !isStudent)}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
            >
              {generatingId === activeStudent.peserta_id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Printer className="w-3.5 h-3.5" />
              )}
              {isStudent ? 'Unduh PDF Rapor' : 'Simpan PDF ke Drive & Unduh'}
            </button>
          </div>
        )}
      </div>

      {!activeStudent ? (
        <EmptyState
          title="Belum ada data peserta didik untuk pratinjau E-Rapor"
          description="Pilih rombongan belajar yang memiliki peserta didik aktif."
        />
      ) : (
        /* A4-Proportioned Preview Sheet */
        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-10 max-w-4xl mx-auto shadow-sm space-y-8">
          {/* Kop Lembaga */}
          <div className="flex items-center gap-4 pb-4 border-b-2 border-slate-900">
            <div className="w-16 h-16 shrink-0">
              <DriveImage
                fileId={identitas.logo_id}
                fallbackSrc="/assets/aistudio/image_cca7e989.png"
                alt="Logo Lembaga"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex-1 text-center">
              <p className="text-xs font-bold tracking-wider text-slate-700">
                PEMERINTAH KABUPATEN GIANYAR
              </p>
              <h2 className="text-lg font-extrabold text-slate-900 uppercase">
                {identitas.nama_lembaga}
              </h2>
              <p className="text-xs text-slate-600">
                {[identitas.alamat, identitas.kecamatan, identitas.kabupaten, identitas.provinsi]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
          </div>

          <div className="text-center">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 uppercase">
              {printConfig.judul_rapor}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Status Validasi:{' '}
              <strong className="text-slate-900">
                {activeRapor?.status_validasi || 'Draft'}
              </strong>
            </p>
          </div>

          {/* Identitas Siswa */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs">
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Nama Peserta Didik</span>
              <span className="font-semibold text-slate-900">{activeStudent.nama_lengkap}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Rombongan Belajar</span>
              <span className="font-semibold text-slate-900">
                {activeRombel?.nama_rombel || '-'}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">NIS / NISN</span>
              <span className="font-mono text-slate-900">
                {activeStudent.nis || '-'} / {activeStudent.nisn || '-'}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Fase / Semester</span>
              <span className="font-semibold text-slate-900">
                {activeStudent.fase} · {sem}
              </span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Satuan Pendidikan</span>
              <span className="font-semibold text-slate-900">{identitas.nama_lembaga}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 py-1">
              <span className="text-slate-500">Tahun Pelajaran</span>
              <span className="font-mono font-semibold text-slate-900">{tp}</span>
            </div>
          </div>

          {/* Tabel Nilai Akademik */}
          <div>
            <h4 className="text-xs font-bold text-slate-900 uppercase mb-2">
              A. Capaian Hasil Belajar Mata Pelajaran
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="py-2 px-3 w-10 text-center">No</th>
                    <th className="py-2 px-3 w-52">Mata Pelajaran</th>
                    <th className="py-2 px-3 w-24 text-center">Nilai Akhir</th>
                    <th className="py-2 px-3">Deskripsi Capaian Kompetensi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {sortedMapels.map((m, idx) => {
                    const rk = rekapMap.get(m.mapel_id);
                    return (
                      <tr key={m.mapel_id} className="align-top">
                        <td className="py-2.5 px-3 text-center font-mono">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{m.nama_mapel}</td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 tabular-nums">
                          {rk?.nilai_akhir || '-'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 leading-relaxed">
                          {rk?.deskripsi_capaian || 'Belum ada deskripsi capaian kompetensi.'}
                        </td>
                      </tr>
                    );
                  })}
                  {sortedMapels.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500">
                        Belum ada mata pelajaran aktif.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Kokurikuler, Kehadiran & Catatan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200">
            <div>
              <h4 className="text-xs font-bold text-slate-900 uppercase mb-2">
                B. Kegiatan Kokurikuler
              </h4>
              {rombelKokurikuler.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada kegiatan kokurikuler.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {rombelKokurikuler.map((k) => {
                    const n = studentNilaiKoku.find((x) => x.kegiatan_id === k.kegiatan_id);
                    return (
                      <li key={k.kegiatan_id} className="p-2.5 rounded border border-slate-200">
                        <p className="font-semibold text-slate-900">{k.nama_kegiatan}</p>
                        <p className="text-blue-700 font-medium mt-0.5">{n?.capaian || '-'}</p>
                        <p className="text-slate-600 mt-0.5">{n?.deskripsi || k.deskripsi}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase mb-2">C. Ketidakhadiran</h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                  <div className="flex justify-between px-3 py-1.5">
                    <span>Sakit</span>
                    <span className="font-mono">{studentKehadiran?.sakit ?? 0} hari</span>
                  </div>
                  <div className="flex justify-between px-3 py-1.5">
                    <span>Izin</span>
                    <span className="font-mono">{studentKehadiran?.izin ?? 0} hari</span>
                  </div>
                  <div className="flex justify-between px-3 py-1.5">
                    <span>Tanpa Keterangan</span>
                    <span className="font-mono">{studentKehadiran?.tanpa_keterangan ?? 0} hari</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase mb-2">
                  D. Catatan Wali Kelas
                </h4>
                <div className="p-3 rounded-lg border border-slate-200 text-xs text-slate-700 leading-relaxed min-h-[60px]">
                  {studentCatatan?.catatan || 'Belum ada catatan wali kelas.'}
                </div>
              </div>
            </div>
          </div>

          {/* Tanda Tangan */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs">
            <div>
              <p className="text-slate-600">Orang Tua / Wali</p>
              <div className="h-14" />
              <p className="font-semibold text-slate-900">(......................................)</p>
            </div>
            <div>
              <p className="text-slate-600">Wali Kelas</p>
              <div className="h-14 flex items-center justify-center">
                {waliKelas?.ttd_id && (
                  <DriveImage
                    fileId={waliKelas.ttd_id}
                    alt="TTD Wali Kelas"
                    className="h-12 object-contain"
                  />
                )}
              </div>
              <p className="font-semibold text-slate-900">
                {waliKelas?.nama_tutor || '(......................................)'}
              </p>
            </div>
            <div>
              <p className="text-slate-600">Kepala Satuan Pendidikan</p>
              <div className="h-14 flex items-center justify-center">
                {identitas.ttd_kepala_id && (
                  <DriveImage
                    fileId={identitas.ttd_kepala_id}
                    alt="TTD Kepala"
                    className="h-12 object-contain"
                  />
                )}
              </div>
              <p className="font-semibold text-slate-900">
                {identitas.kepala_nama || '(......................................)'}
              </p>
              {identitas.kepala_nip && (
                <p className="text-[11px] font-mono text-slate-500">
                  NIP. {identitas.kepala_nip}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LegerNilaiView: React.FC = () => {
  const { db, identitas, activeTahun } = useErapor();
  const [selectedRombel, setSelectedRombel] = useState(db.rombel[0]?.rombel_id || '');
  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';

  const activeMapels = useMemo(
    () =>
      [...db.mataPelajaran]
        .filter((m) => m.status === 'Aktif')
        .sort((a, b) => Number(a.urutan || 99) - Number(b.urutan || 99)),
    [db.mataPelajaran]
  );

  const students = useMemo(
    () => db.pesertaDidik.filter((s) => s.rombel_id === selectedRombel && s.status === 'Aktif'),
    [db.pesertaDidik, selectedRombel]
  );

  const legerRows = useMemo(() => {
    return students.map((s, idx) => {
      const scores = activeMapels.map((m) => {
        const rk = db.rekapNilai.find(
          (r) =>
            r.peserta_id === s.peserta_id &&
            r.mapel_id === m.mapel_id &&
            r.tahun_pelajaran === tp &&
            r.semester === sem
        );
        return rk?.nilai_akhir || '-';
      });
      const numeric = scores.filter((v) => v !== '-' && !isNaN(Number(v))).map(Number);
      const rataRata =
        numeric.length > 0
          ? (numeric.reduce((a, b) => a + b, 0) / numeric.length).toFixed(1)
          : '-';
      return {
        no: idx + 1,
        peserta_id: s.peserta_id,
        nisn: s.nisn || s.nis || '-',
        nama: s.nama_lengkap,
        scores,
        rataRata,
      };
    });
  }, [students, activeMapels, db.rekapNilai, tp, sem]);

  const classAverages = useMemo(() => {
    return activeMapels.map((_, colIdx) => {
      const vals = legerRows
        .map((r) => r.scores[colIdx])
        .filter((v) => v !== '-' && !isNaN(Number(v)))
        .map(Number);
      return vals.length > 0 ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '-';
    });
  }, [activeMapels, legerRows]);

  const rombelObj = db.rombel.find((r) => r.rombel_id === selectedRombel);

  const handleExportExcel = async () => {
    const excelRows = legerRows.map((r) => {
      const obj: Record<string, string | number> = {
        No: r.no,
        NISN: r.nisn,
        'Nama Peserta Didik': r.nama,
      };
      activeMapels.forEach((m, i) => {
        obj[m.nama_mapel] = r.scores[i];
      });
      obj['Rata-Rata'] = r.rataRata;
      return obj;
    });
    await exportObjectsToXlsx(
      excelRows,
      'Leger_Nilai',
      `Leger_Nilai_${rombelObj?.nama_rombel || 'Rombel'}_${sem}.xlsx`
    );
  };

  const handleExportPdf = async () => {
    const blob = await generateLegerPdfBlob({
      identitas,
      rombelName: rombelObj?.nama_rombel || '-',
      tahunPelajaran: tp,
      semester: sem,
      mapels: activeMapels,
      rows: legerRows,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Leger_Nilai_${rombelObj?.nama_rombel || 'Rombel'}_${sem}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Leger Nilai Otomatis</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekapitulasi nilai akhir seluruh mata pelajaran per rombongan belajar ({tp} · {sem}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Ekspor Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            Ekspor PDF
          </button>
        </div>
      </div>

      {legerRows.length === 0 ? (
        <EmptyState
          title="Belum ada peserta didik pada rombel terpilih"
          description="Pilih rombongan belajar lain untuk melihat leger nilai."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border border-slate-200">
            <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold w-10">No</th>
                <th className="py-2.5 px-3 font-semibold">NISN</th>
                <th className="py-2.5 px-3 font-semibold min-w-[180px]">Nama Peserta Didik</th>
                {activeMapels.map((m) => (
                  <th key={m.mapel_id} className="py-2.5 px-3 font-semibold text-center min-w-[90px]">
                    {m.nama_mapel}
                  </th>
                ))}
                <th className="py-2.5 px-3 font-bold text-center bg-blue-50 text-blue-900">
                  Rata-Rata
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {legerRows.map((r) => (
                <tr key={r.peserta_id} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-500">{r.no}</td>
                  <td className="py-2 px-3 font-mono tabular-nums text-slate-600">{r.nisn}</td>
                  <td className="py-2 px-3 font-semibold text-slate-900">{r.nama}</td>
                  {r.scores.map((sc, i) => (
                    <td
                      key={i}
                      className="py-2 px-3 text-center font-mono tabular-nums text-slate-800"
                    >
                      {sc}
                    </td>
                  ))}
                  <td className="py-2 px-3 text-center font-mono tabular-nums font-bold text-blue-800 bg-blue-50/40">
                    {r.rataRata}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-semibold border-t border-slate-300">
                <td colSpan={3} className="py-2.5 px-3 text-right text-slate-800">
                  Rata-Rata Kelas
                </td>
                {classAverages.map((avg, i) => (
                  <td key={i} className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-900">
                    {avg}
                  </td>
                ))}
                <td className="py-2.5 px-3" />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export const LaporanView: React.FC = () => {
  const { db, activeTahun, getFormulaForMapel } = useErapor();
  const tp = activeTahun?.tahun_pelajaran || '2026/2027';
  const sem = activeTahun?.semester || 'Ganjil';

  const rombelSummary = useMemo(() => {
    return db.rombel.map((r) => {
      const students = db.pesertaDidik.filter(
        (s) => s.rombel_id === r.rombel_id && s.status === 'Aktif'
      );
      const rapors = db.rapor.filter(
        (rp) => rp.rombel_id === r.rombel_id && rp.tahun_pelajaran === tp && rp.semester === sem
      );
      const sahCount = rapors.filter((rp) => rp.status_validasi === 'Disahkan Kepala').length;
      const rekaps = db.rekapNilai.filter(
        (rk) =>
          rk.rombel_id === r.rombel_id &&
          rk.tahun_pelajaran === tp &&
          rk.semester === sem &&
          rk.nilai_akhir !== '' &&
          !isNaN(Number(rk.nilai_akhir))
      );
      const avg =
        rekaps.length > 0
          ? (rekaps.reduce((a, b) => a + Number(b.nilai_akhir), 0) / rekaps.length).toFixed(1)
          : '-';
      const tuntasPct =
        rekaps.length > 0
          ? `${Math.round(
              (rekaps.filter(
                (rk) => Number(rk.nilai_akhir) >= getFormulaForMapel(rk.mapel_id).kktp_minimum
              ).length /
                rekaps.length) *
                100
            )}%`
          : '-';

      return {
        rombel_id: r.rombel_id,
        nama_rombel: r.nama_rombel,
        fase: r.fase,
        jumlahSiswa: students.length,
        sahCount,
        avg,
        tuntasPct,
      };
    });
  }, [db, tp, sem, getFormulaForMapel]);

  const handleExportSummary = async () => {
    await exportObjectsToXlsx(
      rombelSummary,
      'Laporan_Hasil_Belajar',
      `Laporan_Akademik_Paket_A_${sem}.xlsx`
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Laporan Akademik & Ketuntasan Satuan Pendidikan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ringkasan capaian hasil belajar dan status penerbitan rapor per rombongan belajar.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportSummary}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Ekspor Laporan Excel
        </button>
      </div>

      {rombelSummary.length === 0 ? (
        <EmptyState
          title="Belum ada data rombel untuk dilaporkan"
          description="Tambahkan rombongan belajar dan rekap nilai untuk melihat laporan akademik."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Rombongan Belajar</th>
                <th className="py-2.5 pr-4 font-semibold">Fase</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Peserta Didik</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Rapor Disahkan</th>
                <th className="py-2.5 pr-4 font-semibold text-right">Rata-Rata Nilai</th>
                <th className="py-2.5 font-semibold text-right">Ketuntasan KKTP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rombelSummary.map((row) => (
                <tr key={row.rombel_id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-semibold text-slate-900">{row.nama_rombel}</td>
                  <td className="py-3 pr-4 text-xs text-blue-700 font-medium">{row.fase}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums">{row.jumlahSiswa}</td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                    {row.sahCount} / {row.jumlahSiswa}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold">
                    {row.avg}
                  </td>
                  <td className="py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {row.tuntasPct}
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
