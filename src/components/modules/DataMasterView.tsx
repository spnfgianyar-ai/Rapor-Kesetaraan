import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { useErapor } from '../../context/EraporContext';
import { IdentitasLembaga, TahunPelajaran } from '../../types/erapor';
import { generateId, validateUploadFile } from '../../utils/crypto';
import { DriveImage } from '../common/UIPrimitives';

export const DataMasterView: React.FC = () => {
  const {
    identitas,
    db,
    saveIdentitas,
    uploadDriveAsset,
    saveRow,
    saveBatchRows,
    removeRow,
    notify,
    requestConfirm,
    isSyncing,
  } = useErapor();

  const [form, setForm] = useState<IdentitasLembaga>(identitas);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingTtd, setUploadingTtd] = useState(false);

  const [newTahun, setNewTahun] = useState('2026/2027');
  const [newSemester, setNewSemester] = useState<'Ganjil' | 'Genap'>('Ganjil');

  useEffect(() => {
    setForm(identitas);
  }, [identitas]);

  const handleSaveIdentitas = (e: React.FormEvent) => {
    e.preventDefault();
    requestConfirm({
      title: 'Simpan Identitas Lembaga?',
      message: `Perbarui data identitas ${form.nama_lembaga} ke Google Sheets?`,
      confirmLabel: 'Simpan Perubahan',
      onConfirm: async () => {
        await saveIdentitas(form);
        notify('success', 'Identitas Lembaga tersimpan');
      },
    });
  };

  const handleUploadAsset = async (
    file: File | undefined,
    kind: 'logo' | 'ttd'
  ) => {
    if (!file) return;
    const check = validateUploadFile(file, 'image');
    if (!check.valid) {
      notify('error', 'Berkas tidak valid', check.error);
      return;
    }

    if (kind === 'logo') setUploadingLogo(true);
    else setUploadingTtd(true);

    try {
      const folderKey = kind === 'logo' ? 'logoLembagaId' : 'tandaTanganId';
      const fileId = await uploadDriveAsset(
        folderKey,
        file,
        `${kind}_${Date.now()}_${file.name}`,
        file.type
      );
      const updated =
        kind === 'logo'
          ? { ...form, logo_id: fileId }
          : { ...form, ttd_kepala_id: fileId };
      setForm(updated);
      await saveIdentitas(updated);
      notify(
        'success',
        kind === 'logo' ? 'Logo lembaga diperbarui' : 'Tanda tangan kepala diperbarui',
        'Berkas tersimpan di Google Drive dan ID dicatat ke Google Sheets.'
      );
    } catch (err: unknown) {
      notify(
        'error',
        'Gagal mengunggah berkas',
        err instanceof Error ? err.message : undefined
      );
    } finally {
      setUploadingLogo(false);
      setUploadingTtd(false);
    }
  };

  const handleAddTahun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTahun.trim()) return;
    const record: TahunPelajaran = {
      tahun_id: generateId('TP'),
      tahun_pelajaran: newTahun.trim(),
      semester: newSemester,
      status_aktif: db.tahunPelajaran.length === 0 ? 'Aktif' : 'Tidak Aktif',
    };
    await saveRow(
      'TAHUN_PELAJARAN',
      'tahun_id',
      record as unknown as Record<string, unknown>,
      `Menambah Tahun Pelajaran ${record.tahun_pelajaran} (${record.semester})`
    );
    notify('success', 'Tahun pelajaran ditambahkan');
  };

  const handleSetAktif = (tp: TahunPelajaran) => {
    requestConfirm({
      title: 'Aktifkan Tahun Pelajaran?',
      message: `Jadikan Tahun Pelajaran ${tp.tahun_pelajaran} Semester ${tp.semester} sebagai periode aktif seluruh aplikasi?`,
      confirmLabel: 'Aktifkan Periode',
      onConfirm: async () => {
        const updated = db.tahunPelajaran.map((item) => ({
          ...item,
          status_aktif: item.tahun_id === tp.tahun_id ? 'Aktif' : 'Tidak Aktif',
        }));
        await saveBatchRows(
          'TAHUN_PELAJARAN',
          'tahun_id',
          updated as unknown as Array<Record<string, unknown>>,
          `Mengaktifkan TP ${tp.tahun_pelajaran} Semester ${tp.semester}`
        );
        notify('success', 'Periode aktif diperbarui');
      },
    });
  };

  const handleDeleteTahun = (tp: TahunPelajaran) => {
    requestConfirm({
      title: 'Hapus Tahun Pelajaran?',
      message: `Hapus data Tahun Pelajaran ${tp.tahun_pelajaran} (${tp.semester}) dari Google Sheets?`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        await removeRow(
          'TAHUN_PELAJARAN',
          'tahun_id',
          tp.tahun_id,
          `Menghapus TP ${tp.tahun_pelajaran} (${tp.semester})`
        );
        notify('success', 'Tahun pelajaran dihapus');
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Identitas Lembaga */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-200">
          <h2 className="text-lg font-bold text-slate-900">Identitas Satuan Pendidikan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Data resmi ini digunakan pada kop rapor, halaman depan rapor PDF, dan dokumen leger.
          </p>
        </div>

        <form onSubmit={handleSaveIdentitas} className="mt-6 space-y-6">
          {/* Logo & TTD Upload Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-4">
              <div className="w-16 h-16 bg-white border border-slate-200 rounded-lg p-1.5 shrink-0 flex items-center justify-center">
                <DriveImage
                  fileId={form.logo_id}
                  fallbackSrc="/assets/aistudio/image_cca7e989.png"
                  alt="Logo Lembaga"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900">Logo Resmi Lembaga</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Disimpan di folder Drive 01_LOGO_LEMBAGA
                </p>
                <label className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                  {uploadingLogo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingLogo ? 'Mengunggah...' : 'Ganti Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingLogo}
                    onChange={(e) => handleUploadAsset(e.target.files?.[0], 'logo')}
                  />
                </label>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-4">
              <div className="w-24 h-16 bg-white border border-slate-200 rounded-lg p-1.5 shrink-0 flex items-center justify-center">
                <DriveImage
                  fileId={form.ttd_kepala_id}
                  initials="TTD"
                  alt="Tanda Tangan Kepala"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  Tanda Tangan Kepala Satuan Pendidikan
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Format PNG transparan disarankan · 04_TANDA_TANGAN
                </p>
                <label className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50 cursor-pointer">
                  {uploadingTtd ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingTtd ? 'Mengunggah...' : 'Unggah TTD'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingTtd}
                    onChange={(e) => handleUploadAsset(e.target.files?.[0], 'ttd')}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lembaga</label>
              <input
                type="text"
                required
                value={form.nama_lembaga}
                onChange={(e) => setForm({ ...form, nama_lembaga: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={form.npsn}
                onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Lengkap</label>
              <input
                type="text"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Desa / Kelurahan</label>
              <input
                type="text"
                value={form.desa}
                onChange={(e) => setForm({ ...form, desa: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kecamatan</label>
              <input
                type="text"
                value={form.kecamatan}
                onChange={(e) => setForm({ ...form, kecamatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kabupaten</label>
              <input
                type="text"
                value={form.kabupaten}
                onChange={(e) => setForm({ ...form, kabupaten: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Provinsi</label>
              <input
                type="text"
                value={form.provinsi}
                onChange={(e) => setForm({ ...form, provinsi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Kode Pos</label>
              <input
                type="text"
                value={form.kode_pos}
                onChange={(e) => setForm({ ...form, kode_pos: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Telepon</label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Lembaga</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Website</label>
              <input
                type="text"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Kepala Satuan Pendidikan
              </label>
              <input
                type="text"
                value={form.kepala_nama || ''}
                onChange={(e) => setForm({ ...form, kepala_nama: e.target.value })}
                placeholder="Nama lengkap beserta gelar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                NIP / NIPPPK Kepala
              </label>
              <input
                type="text"
                value={form.kepala_nip || ''}
                onChange={(e) => setForm({ ...form, kepala_nip: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSyncing}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-60"
            >
              Simpan Identitas Lembaga
            </button>
          </div>
        </form>
      </section>

      {/* Tahun Pelajaran & Semester */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tahun Pelajaran & Semester</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola periode akademik aktif untuk pengisian nilai, kehadiran, dan penerbitan rapor.
            </p>
          </div>

          <form onSubmit={handleAddTahun} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              required
              value={newTahun}
              onChange={(e) => setNewTahun(e.target.value)}
              placeholder="2026/2027"
              className="w-28 px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
            <select
              value={newSemester}
              onChange={(e) => setNewSemester(e.target.value as 'Ganjil' | 'Genap')}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
            <button
              type="submit"
              disabled={isSyncing}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Periode
            </button>
          </form>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Tahun Pelajaran</th>
                <th className="py-2.5 pr-4 font-semibold">Semester</th>
                <th className="py-2.5 pr-4 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.tahunPelajaran.map((tp) => (
                <tr key={tp.tahun_id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono font-medium text-slate-900">
                    {tp.tahun_pelajaran}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{tp.semester}</td>
                  <td className="py-3 pr-4">
                    {tp.status_aktif === 'Aktif' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        Tidak Aktif
                      </span>
                    )}
                  </td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    {tp.status_aktif !== 'Aktif' && (
                      <button
                        type="button"
                        onClick={() => handleSetAktif(tp)}
                        className="px-3 py-1.5 text-xs font-medium text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50"
                      >
                        Jadikan Aktif
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteTahun(tp)}
                      className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                      title="Hapus periode"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
