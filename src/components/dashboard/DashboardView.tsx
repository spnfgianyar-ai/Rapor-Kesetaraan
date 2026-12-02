import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  GraduationCap,
  Layers,
  Users,
} from 'lucide-react';
import { useErapor } from '../../context/EraporContext';
import { DriveImage } from '../common/UIPrimitives';

export const DashboardView: React.FC = () => {
  const {
    db,
    identitas,
    activeTahun,
    session,
    setActiveMenu,
    getFormulaForMapel,
  } = useErapor();

  const stats = useMemo(() => {
    const activeStudents = db.pesertaDidik.filter((s) => s.status === 'Aktif');
    const tp = activeTahun?.tahun_pelajaran || '';
    const sem = activeTahun?.semester || '';

    const activeRombel = tp
      ? db.rombel.filter((r) => r.tahun_pelajaran === tp)
      : db.rombel;

    const currentRapors = db.rapor.filter(
      (r) => (!tp || r.tahun_pelajaran === tp) && (!sem || r.semester === sem)
    );
    const raporSelesai = currentRapors.filter((r) => r.status_validasi === 'Disahkan Kepala').length;
    const raporBelum = Math.max(0, activeStudents.length - raporSelesai);

    return {
      totalSiswa: activeStudents.length,
      totalTutor: db.tutor.length,
      totalRombel: activeRombel.length,
      raporSelesai,
      raporBelum,
    };
  }, [db, activeTahun]);

  // Subject average chart data from REKAP_NILAI
  const mapelChartData = useMemo(() => {
    const tp = activeTahun?.tahun_pelajaran || '';
    const sem = activeTahun?.semester || '';
    const activeMapels = db.mataPelajaran.filter((m) => m.status === 'Aktif');

    return activeMapels.slice(0, 10).map((m) => {
      const scores = db.rekapNilai
        .filter(
          (r) =>
            r.mapel_id === m.mapel_id &&
            (!tp || r.tahun_pelajaran === tp) &&
            (!sem || r.semester === sem) &&
            !isNaN(Number(r.nilai_akhir)) &&
            r.nilai_akhir !== ''
        )
        .map((r) => Number(r.nilai_akhir));

      const avg =
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
          : 0;

      const formula = getFormulaForMapel(m.mapel_id);
      const tuntasCount = scores.filter((s) => s >= formula.kktp_minimum).length;
      return {
        mapel_id: m.mapel_id,
        nama: m.nama_mapel,
        avg,
        count: scores.length,
        tuntasCount,
        kktp: formula.kktp_minimum,
      };
    });
  }, [db.mataPelajaran, db.rekapNilai, activeTahun, getFormulaForMapel]);

  // Overall KKTP mastery statistics
  const masteryStats = useMemo(() => {
    const tp = activeTahun?.tahun_pelajaran || '';
    const sem = activeTahun?.semester || '';
    const relevant = db.rekapNilai.filter(
      (r) =>
        (!tp || r.tahun_pelajaran === tp) &&
        (!sem || r.semester === sem) &&
        r.nilai_akhir !== '' &&
        !isNaN(Number(r.nilai_akhir))
    );
    let tuntas = 0;
    let perluPendampingan = 0;
    relevant.forEach((r) => {
      const kktp = getFormulaForMapel(r.mapel_id).kktp_minimum;
      if (Number(r.nilai_akhir) >= kktp) tuntas += 1;
      else perluPendampingan += 1;
    });
    const total = tuntas + perluPendampingan;
    const pct = total > 0 ? Math.round((tuntas / total) * 100) : 0;
    return { tuntas, perluPendampingan, total, pct };
  }, [db.rekapNilai, activeTahun, getFormulaForMapel]);

  // Student personal view when logged in as Peserta Didik
  const isStudent = session?.user.role === 'Peserta Didik';
  const linkedStudent = useMemo(() => {
    if (!isStudent) return null;
    return (
      db.pesertaDidik.find(
        (p) =>
          p.peserta_id === session?.user.linked_entity_id ||
          p.nama_lengkap.toLowerCase() === session?.user.nama.toLowerCase()
      ) || null
    );
  }, [isStudent, db.pesertaDidik, session]);

  const recentLogs = useMemo(() => {
    const userMap = new Map(db.users.map((u) => [u.user_id, u.nama]));
    return [...db.logAktivitas]
      .sort((a, b) => new Date(b.waktu).getTime() - new Date(a.waktu).getTime())
      .slice(0, 8)
      .map((l) => ({
        ...l,
        userName: userMap.get(l.user_id) || l.user_id,
      }));
  }, [db.logAktivitas, db.users]);

  return (
    <div className="space-y-6">
      {/* Institutional Header Banner */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-200 p-1.5 shrink-0 flex items-center justify-center">
            <DriveImage
              fileId={identitas.logo_id}
              fallbackSrc="/assets/aistudio/image_cca7e989.png"
              alt="Logo UPTD SPNF SKB Kab. Gianyar"
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {identitas.nama_lembaga || 'UPTD SPNF SKB Kab. Gianyar'}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 mt-1">
              <span>Pendidikan Kesetaraan Paket A · Kurikulum Merdeka 2026</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-blue-700">
                Tahun Pelajaran {activeTahun?.tahun_pelajaran || 'Belum Diatur'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-amber-700">
                Semester {activeTahun?.semester || '-'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isStudent ? (
            <button
              type="button"
              onClick={() => setActiveMenu('e_rapor')}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Lihat Rapor Saya
              <ArrowUpRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveMenu('input_nilai')}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              Input Penilaian
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {isStudent && linkedStudent ? (
        <section className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-base font-bold text-slate-900">Ringkasan Akademik Peserta Didik</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-sm">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Nama / NISN</p>
              <p className="font-semibold text-slate-900 mt-1">{linkedStudent.nama_lengkap}</p>
              <p className="text-xs font-mono text-slate-600 mt-0.5">
                NIS {linkedStudent.nis || '-'} · NISN {linkedStudent.nisn || '-'}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Rombongan Belajar & Fase</p>
              <p className="font-semibold text-slate-900 mt-1">
                {db.rombel.find((r) => r.rombel_id === linkedStudent.rombel_id)?.nama_rombel || '-'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">{linkedStudent.fase || '-'}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Status Rapor Semester Aktif</p>
              <p className="font-semibold text-slate-900 mt-1">
                {db.rapor.find(
                  (r) =>
                    r.peserta_id === linkedStudent.peserta_id &&
                    r.tahun_pelajaran === activeTahun?.tahun_pelajaran &&
                    r.semester === activeTahun?.semester
                )?.status_validasi || 'Belum Diterbitkan'}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 5 Primary KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Peserta Didik Aktif</span>
                <GraduationCap className="w-4 h-4 text-blue-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums font-mono">
                {stats.totalSiswa}
              </p>
              <p className="text-xs text-slate-500 mt-1">Terdaftar di Paket A</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Tutor / Pendidik</span>
                <Users className="w-4 h-4 text-blue-700" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums font-mono">
                {stats.totalTutor}
              </p>
              <p className="text-xs text-slate-500 mt-1">Pendidik & Wali Kelas</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Rombongan Belajar</span>
                <Layers className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums font-mono">
                {stats.totalRombel}
              </p>
              <p className="text-xs text-slate-500 mt-1">Kelas belajar aktif</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Rapor Disahkan</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-700 mt-2 tabular-nums font-mono">
                {stats.raporSelesai}
              </p>
              <p className="text-xs text-slate-500 mt-1">Siap unduh & cetak</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Rapor Belum Selesai</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-amber-700 mt-2 tabular-nums font-mono">
                {stats.raporBelum}
              </p>
              <p className="text-xs text-slate-500 mt-1">Menunggu nilai / validasi</p>
            </div>
          </section>

          {/* Charts & Attainment Section */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bar Chart: Rata-rata Hasil Belajar per Mata Pelajaran */}
            <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Grafik Perkembangan Hasil Belajar per Mata Pelajaran
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rata-rata nilai akhir rekapitulasi semester aktif
                  </p>
                </div>
                <BookOpenCheck className="w-5 h-5 text-blue-700 shrink-0" />
              </div>

              {mapelChartData.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Belum ada mata pelajaran yang dikonfigurasi.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Tambahkan mata pelajaran pada menu Mata Pelajaran untuk memantau grafik nilai.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3.5">
                  {mapelChartData.map((row) => (
                    <div key={row.mapel_id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 truncate pr-3">
                          {row.nama}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {row.count > 0 ? `${row.avg} (${row.count} siswa)` : 'Belum dinilai'}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            row.avg >= row.kktp ? 'bg-blue-700' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, row.avg))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Ketercapaian TP Summary */}
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Statistik Ketuntasan Tujuan Pembelajaran
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Berdasarkan kriteria ketercapaian tujuan pembelajaran (KKTP) aktif
                </p>

                <div className="mt-6 flex items-center justify-center">
                  <div className="relative w-36 h-36 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                      <circle
                        cx="60"
                        cy="60"
                        r="50"
                        fill="none"
                        stroke="#e2e8f0"
                        strokeWidth="12"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="50"
                        fill="none"
                        stroke="#1d4ed8"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={314.16}
                        strokeDashoffset={314.16 - (314.16 * masteryStats.pct) / 100}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                        {masteryStats.pct}%
                      </span>
                      <span className="text-[11px] text-slate-500">Tercapai</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Memenuhi KKTP</span>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {masteryStats.tuntas} capaian
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Perlu Pendampingan</span>
                  <span className="font-mono font-semibold text-amber-700 tabular-nums">
                    {masteryStats.perluPendampingan} capaian
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Total Rekap Terproses</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {masteryStats.total}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Activity Log */}
          <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">Aktivitas Terbaru Pengguna</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Catatan audit perubahan data pada Google Sheets
                </p>
              </div>
            </div>

            {recentLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Belum ada riwayat aktivitas tercatat.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 mt-2">
                {recentLogs.map((log) => (
                  <div
                    key={log.log_id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">{log.userName}</span>
                      <span className="text-slate-400 mx-1.5">·</span>
                      <span className="font-medium text-blue-700">{log.aktivitas}</span>
                      <span className="text-slate-400 mx-1.5">—</span>
                      <span className="text-slate-600">{log.keterangan}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {new Date(log.waktu).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
