import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CatatanWali,
  IdentitasLembaga,
  Kehadiran,
  Kokurikuler,
  MataPelajaran,
  NilaiKokurikuler,
  PesertaDidik,
  RaporPrintConfig,
  RekapNilai,
  Rombel,
  Tutor,
} from '../types/erapor';
import { fetchDriveFileBlob } from '../services/googleDrive';
import { getAccessToken } from '../services/googleAuth';
import { formatIndonesianDate } from './crypto';

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function resolveImageDataUrl(
  driveFileId?: string,
  fallbackPublicPath?: string
): Promise<string | null> {
  const token = getAccessToken();
  if (driveFileId && token) {
    try {
      const blob = await fetchDriveFileBlob(token, driveFileId);
      return await blobToDataUrl(blob);
    } catch {
      // Fallback below
    }
  }
  if (fallbackPublicPath) {
    try {
      const res = await fetch(fallbackPublicPath);
      if (res.ok) {
        const blob = await res.blob();
        return await blobToDataUrl(blob);
      }
    } catch {
      return null;
    }
  }
  return null;
}

export interface BuildRaporPdfParams {
  identitas: IdentitasLembaga;
  student: PesertaDidik;
  rombel?: Rombel;
  waliKelas?: Tutor;
  tahunPelajaran: string;
  semester: string;
  mapelList: MataPelajaran[];
  rekapList: RekapNilai[];
  kehadiran?: Kehadiran;
  catatanWali?: CatatanWali;
  kokurikulerList: Kokurikuler[];
  nilaiKokurikulerList: NilaiKokurikuler[];
  printConfig: RaporPrintConfig;
}

export async function generateRaporPdfBlob(params: BuildRaporPdfParams): Promise<Blob> {
  const {
    identitas,
    student,
    rombel,
    waliKelas,
    tahunPelajaran,
    semester,
    mapelList,
    rekapList,
    kehadiran,
    catatanWali,
    kokurikulerList,
    nilaiKokurikulerList,
    printConfig,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;

  const [logoData, studentPhotoData, waliTtdData, kepalaTtdData] = await Promise.all([
    resolveImageDataUrl(identitas.logo_id, '/assets/aistudio/image_cca7e989.png'),
    printConfig.tampilkan_foto_siswa ? resolveImageDataUrl(student.foto_id) : Promise.resolve(null),
    resolveImageDataUrl(waliKelas?.ttd_id),
    resolveImageDataUrl(identitas.ttd_kepala_id),
  ]);

  // === HALAMAN 1 ===
  if (logoData) {
    doc.addImage(logoData, 'PNG', margin, 11, 18, 18);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PEMERINTAH KABUPATEN GIANYAR', pageWidth / 2 + 5, 14, { align: 'center' });
  doc.setFontSize(13);
  doc.text((identitas.nama_lembaga || 'UPTD SPNF SKB KAB. GIANYAR').toUpperCase(), pageWidth / 2 + 5, 20, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const addressLine = [identitas.alamat, identitas.kecamatan, identitas.kabupaten, identitas.provinsi]
    .filter(Boolean)
    .join(', ');
  doc.text(addressLine || 'Kabupaten Gianyar, Bali', pageWidth / 2 + 5, 25, { align: 'center' });
  const contactLine = [
    identitas.npsn ? `NPSN: ${identitas.npsn}` : '',
    identitas.telepon ? `Telp: ${identitas.telepon}` : '',
    identitas.email ? `Email: ${identitas.email}` : '',
  ]
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) {
    doc.text(contactLine, pageWidth / 2 + 5, 29, { align: 'center' });
  }

  doc.setLineWidth(0.7);
  doc.line(margin, 32.5, pageWidth - margin, 32.5);
  doc.setLineWidth(0.2);
  doc.line(margin, 33.5, pageWidth - margin, 33.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(
    printConfig.judul_rapor || 'RAPOR PESERTA DIDIK PENDIDIKAN KESETARAAN PAKET A',
    pageWidth / 2,
    40,
    { align: 'center' }
  );

  // Student Identity Block
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const leftColX = margin;
  const rightColX = 112;
  const infoStartY = 47;

  doc.text('Nama Peserta Didik', leftColX, infoStartY);
  doc.text(`: ${student.nama_lengkap}`, leftColX + 35, infoStartY);

  doc.text('NIS / NISN', leftColX, infoStartY + 5);
  doc.text(`: ${student.nis || '-'} / ${student.nisn || '-'}`, leftColX + 35, infoStartY + 5);

  doc.text('Tempat, Tgl Lahir', leftColX, infoStartY + 10);
  doc.text(
    `: ${student.tempat_lahir || '-'}, ${
      student.tanggal_lahir ? formatIndonesianDate(student.tanggal_lahir) : '-'
    }`,
    leftColX + 35,
    infoStartY + 10
  );

  doc.text('Satuan Pendidikan', leftColX, infoStartY + 15);
  doc.text(`: ${identitas.nama_lembaga}`, leftColX + 35, infoStartY + 15);

  doc.text('Rombel / Kelas', rightColX, infoStartY);
  doc.text(`: ${rombel?.nama_rombel || '-'}`, rightColX + 30, infoStartY);

  doc.text('Fase', rightColX, infoStartY + 5);
  doc.text(`: ${student.fase || rombel?.fase || '-'}`, rightColX + 30, infoStartY + 5);

  doc.text('Semester', rightColX, infoStartY + 10);
  doc.text(`: ${semester}`, rightColX + 30, infoStartY + 10);

  doc.text('Tahun Pelajaran', rightColX, infoStartY + 15);
  doc.text(`: ${tahunPelajaran}`, rightColX + 30, infoStartY + 15);

  if (studentPhotoData) {
    doc.addImage(studentPhotoData, 'JPEG', pageWidth - margin - 18, infoStartY - 2, 18, 22);
  }

  // Academic Grades Table
  const sortedMapels = [...mapelList]
    .filter((m) => m.status === 'Aktif')
    .sort((a, b) => Number(a.urutan || 99) - Number(b.urutan || 99));

  const rekapByMapel = new Map(rekapList.map((r) => [r.mapel_id, r]));

  const gradeRows = sortedMapels.map((m, idx) => {
    const rk = rekapByMapel.get(m.mapel_id);
    return [
      String(idx + 1),
      m.nama_mapel,
      rk?.nilai_akhir || '-',
      rk?.deskripsi_capaian || 'Belum ada deskripsi capaian kompetensi.',
    ];
  });

  autoTable(doc, {
    startY: 68,
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
    body:
      gradeRows.length > 0
        ? gradeRows
        : [['-', 'Belum ada mata pelajaran aktif', '-', '-']],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 39, 68],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 46, fontStyle: 'bold' },
      2: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 'auto' },
    },
    margin: { left: margin, right: margin },
  });

  // Footer Halaman 1
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `${student.nama_lengkap} · ${identitas.nama_lembaga} · TP ${tahunPelajaran}`,
    margin,
    287
  );
  doc.text('Halaman 1 dari 2', pageWidth - margin, 287, { align: 'right' });

  // === HALAMAN 2 ===
  doc.addPage();
  doc.setTextColor(15, 23, 42);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. KEGIATAN KOKURIKULER & PROJEK PENGUATAN KARAKTER', margin, 18);

  const nilaiKokuMap = new Map(nilaiKokurikulerList.map((n) => [n.kegiatan_id, n]));
  const kokuRows = kokurikulerList.map((k, idx) => {
    const n = nilaiKokuMap.get(k.kegiatan_id);
    return [
      String(idx + 1),
      k.nama_kegiatan,
      n?.capaian || '-',
      n?.deskripsi || k.deskripsi || '-',
    ];
  });

  autoTable(doc, {
    startY: 22,
    head: [['No', 'Nama Kegiatan / Projek', 'Capaian', 'Keterangan / Deskripsi']],
    body:
      kokuRows.length > 0
        ? kokuRows
        : [['-', 'Belum ada kegiatan kokurikuler pada semester ini.', '-', '-']],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 39, 68],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 48 },
      2: { cellWidth: 38 },
      3: { cellWidth: 'auto' },
    },
    margin: { left: margin, right: margin },
  });

  const afterKokuY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('C. KETIDAKHADIRAN PESERTA DIDIK', margin, afterKokuY);

  autoTable(doc, {
    startY: afterKokuY + 3,
    head: [['Keterangan Ketidakhadiran', 'Jumlah Hari']],
    body: [
      ['Sakit', `${kehadiran?.sakit ?? '0'} hari`],
      ['Izin', `${kehadiran?.izin ?? '0'} hari`],
      ['Tanpa Keterangan', `${kehadiran?.tanpa_keterangan ?? '0'} hari`],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 39, 68],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 80 },
      1: { cellWidth: 40, halign: 'center' },
    },
    margin: { left: margin, right: margin },
  });

  const afterAbsenY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('D. CATATAN PERKEMBANGAN & WALI KELAS', margin, afterAbsenY);

  autoTable(doc, {
    startY: afterAbsenY + 3,
    body: [
      [
        catatanWali?.catatan ||
          'Ananda mengikuti pembelajaran Pendidikan Kesetaraan Paket A dengan baik. Terus tingkatkan semangat belajar dan kemandirian.',
      ],
    ],
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 4,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      minCellHeight: 20,
    },
    margin: { left: margin, right: margin },
  });

  const signStartY =
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;

  const tanggalStr = `${printConfig.tempat_terbit || 'Gianyar'}, ${formatIndonesianDate(
    printConfig.tanggal_terbit
  )}`;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Mengetahui,', margin, signStartY);
  doc.text('Orang Tua / Wali Peserta Didik', margin, signStartY + 5);
  doc.text('(............................................)', margin, signStartY + 28);

  doc.text(tanggalStr, 130, signStartY);
  doc.text('Wali Kelas,', 130, signStartY + 5);
  if (waliTtdData) {
    doc.addImage(waliTtdData, 'PNG', 132, signStartY + 7, 26, 14);
  }
  doc.setFont('helvetica', 'bold');
  doc.text(waliKelas?.nama_tutor || '............................................', 130, signStartY + 26);
  doc.setFont('helvetica', 'normal');
  if (waliKelas?.nuptk) {
    doc.text(`NUPTK/NIP: ${waliKelas.nuptk}`, 130, signStartY + 30.5);
  }

  // Kepala Satuan Pendidikan Signature Block centered below
  const kepalaY = signStartY + 40;
  doc.text('Mengetahui,', pageWidth / 2, kepalaY, { align: 'center' });
  doc.text(
    `Kepala ${identitas.nama_lembaga || 'UPTD SPNF SKB Kab. Gianyar'}`,
    pageWidth / 2,
    kepalaY + 5,
    { align: 'center' }
  );
  if (kepalaTtdData) {
    doc.addImage(kepalaTtdData, 'PNG', pageWidth / 2 - 14, kepalaY + 7, 28, 15);
  }
  doc.setFont('helvetica', 'bold');
  doc.text(
    identitas.kepala_nama || '............................................',
    pageWidth / 2,
    kepalaY + 27,
    { align: 'center' }
  );
  doc.setFont('helvetica', 'normal');
  if (identitas.kepala_nip) {
    doc.text(`NIP/NIPPPK: ${identitas.kepala_nip}`, pageWidth / 2, kepalaY + 31.5, {
      align: 'center',
    });
  }

  // Footer Halaman 2
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(printConfig.catatan_kaki || identitas.nama_lembaga, margin, 287);
  doc.text('Halaman 2 dari 2', pageWidth - margin, 287, { align: 'right' });

  return doc.output('blob');
}

export async function generateLegerPdfBlob(params: {
  identitas: IdentitasLembaga;
  rombelName: string;
  tahunPelajaran: string;
  semester: string;
  mapels: MataPelajaran[];
  rows: Array<{
    no: number;
    nisn: string;
    nama: string;
    scores: string[];
    rataRata: string;
  }>;
}): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(
    `LEGER NILAI PESERTA DIDIK — ${(params.identitas.nama_lembaga || 'UPTD SPNF SKB KAB. GIANYAR').toUpperCase()}`,
    14,
    14
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Rombel: ${params.rombelName}   |   Tahun Pelajaran: ${params.tahunPelajaran}   |   Semester: ${params.semester}`,
    14,
    20
  );

  const head = [
    ['No', 'NISN', 'Nama Peserta Didik', ...params.mapels.map((m) => m.nama_mapel), 'Rata-Rata'],
  ];
  const body = params.rows.map((r) => [
    String(r.no),
    r.nisn || '-',
    r.nama,
    ...r.scores,
    r.rataRata,
  ]);

  autoTable(doc, {
    startY: 25,
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2 },
    headStyles: { fillColor: [15, 39, 68], textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  return doc.output('blob');
}
