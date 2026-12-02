import { DatabaseState, SheetName } from '../types/erapor';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';

export const DB_SPREADSHEET_NAME = 'DB_E_RAPOR_PAKET_A_SKB_GIANYAR';

export const SHEET_HEADERS: Record<SheetName, string[]> = {
  USERS: [
    'user_id',
    'username',
    'password_hash',
    'role',
    'nama',
    'email',
    'status',
    'foto_id',
    'linked_entity_id',
  ],
  IDENTITAS_LEMBAGA: [
    'nama_lembaga',
    'npsn',
    'alamat',
    'desa',
    'kecamatan',
    'kabupaten',
    'provinsi',
    'kode_pos',
    'telepon',
    'email',
    'website',
    'logo_id',
    'kepala_nama',
    'kepala_nip',
    'ttd_kepala_id',
  ],
  PESERTA_DIDIK: [
    'peserta_id',
    'nis',
    'nisn',
    'nama_lengkap',
    'jenis_kelamin',
    'tempat_lahir',
    'tanggal_lahir',
    'agama',
    'alamat',
    'nama_ayah',
    'nama_ibu',
    'pekerjaan_orang_tua',
    'nomor_telepon',
    'rombel_id',
    'fase',
    'status',
    'foto_id',
  ],
  TUTOR: [
    'tutor_id',
    'nuptk',
    'nama_tutor',
    'jenis_kelamin',
    'pendidikan',
    'email',
    'nomor_hp',
    'jabatan',
    'foto_id',
    'ttd_id',
  ],
  ROMBEL: [
    'rombel_id',
    'nama_rombel',
    'fase',
    'tingkat',
    'tahun_pelajaran',
    'semester',
    'wali_kelas_id',
  ],
  TAHUN_PELAJARAN: ['tahun_id', 'tahun_pelajaran', 'semester', 'status_aktif'],
  MATA_PELAJARAN: ['mapel_id', 'nama_mapel', 'kelompok_mapel', 'fase', 'urutan', 'status'],
  KURIKULUM: [
    'kurikulum_id',
    'mapel_id',
    'fase',
    'elemen',
    'capaian_pembelajaran',
    'tujuan_pembelajaran',
    'indikator',
    'tahun_berlaku',
  ],
  PENUGASAN_TUTOR: ['penugasan_id', 'tutor_id', 'mapel_id', 'rombel_id', 'tahun_pelajaran'],
  PENILAIAN: [
    'penilaian_id',
    'peserta_id',
    'mapel_id',
    'rombel_id',
    'tutor_id',
    'tujuan_pembelajaran_id',
    'jenis_asesmen',
    'tanggal',
    'nilai',
    'deskripsi',
    'semester',
    'tahun_pelajaran',
  ],
  REKAP_NILAI: [
    'rekap_id',
    'peserta_id',
    'mapel_id',
    'rombel_id',
    'nilai_akhir',
    'deskripsi_capaian',
    'semester',
    'tahun_pelajaran',
  ],
  KEHADIRAN: [
    'kehadiran_id',
    'peserta_id',
    'rombel_id',
    'semester',
    'tahun_pelajaran',
    'sakit',
    'izin',
    'tanpa_keterangan',
  ],
  CATATAN_WALI: [
    'catatan_id',
    'peserta_id',
    'wali_kelas_id',
    'catatan',
    'semester',
    'tahun_pelajaran',
  ],
  KOKURIKULER: [
    'kegiatan_id',
    'nama_kegiatan',
    'deskripsi',
    'rombel_id',
    'semester',
    'tahun_pelajaran',
  ],
  NILAI_KOKURIKULER: ['id', 'kegiatan_id', 'peserta_id', 'capaian', 'deskripsi'],
  RAPOR: [
    'rapor_id',
    'peserta_id',
    'rombel_id',
    'semester',
    'tahun_pelajaran',
    'status_validasi',
    'tanggal_cetak',
    'file_pdf_id',
  ],
  PENGATURAN: ['setting_id', 'nama_setting', 'nilai_setting'],
  LOG_AKTIVITAS: ['log_id', 'user_id', 'aktivitas', 'waktu', 'keterangan'],
};

const ALL_SHEETS = Object.keys(SHEET_HEADERS) as SheetName[];

// Client-side write lock to serialize Google Sheets mutations (equivalent to GAS LockService)
let writeQueue: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => undefined);
  return next;
}

export async function findDatabaseSpreadsheet(token: string): Promise<string | null> {
  const q = `name = '${DB_SPREADSHEET_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal mencari database spreadsheet: ${err}`);
  }
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

export async function setupDatabaseSpreadsheet(
  token: string,
  rootFolderId?: string,
  existingSpreadsheetId?: string
): Promise<string> {
  return withWriteLock(async () => {
    let spreadsheetId = existingSpreadsheetId || (await findDatabaseSpreadsheet(token));
    let existingSheetTitles = new Set<string>();

    if (!spreadsheetId) {
      const createRes = await fetch(SHEETS_API, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: {
            title: DB_SPREADSHEET_NAME,
            timeZone: 'Asia/Makassar',
          },
          sheets: ALL_SHEETS.map((title) => ({
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          })),
        }),
      });
      if (!createRes.ok) {
        const err = await createRes.text();
        throw new Error(`Gagal membuat spreadsheet database: ${err}`);
      }
      const created = await createRes.json();
      spreadsheetId = created.spreadsheetId as string;

      if (rootFolderId) {
        await fetch(
          `${DRIVE_API}/files/${encodeURIComponent(
            spreadsheetId
          )}?addParents=${encodeURIComponent(rootFolderId)}&fields=id`,
          {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          }
        );
      }
    } else {
      const metaRes = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!metaRes.ok) {
        const err = await metaRes.text();
        throw new Error(`Gagal membaca metadata spreadsheet: ${err}`);
      }
      const meta = await metaRes.json();
      existingSheetTitles = new Set(
        (meta.sheets || []).map((s: { properties: { title: string } }) => s.properties.title)
      );

      const missingSheets = ALL_SHEETS.filter((name) => !existingSheetTitles.has(name));
      if (missingSheets.length > 0) {
        const batchAddRes = await fetch(
          `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              requests: missingSheets.map((title) => ({
                addSheet: {
                  properties: {
                    title,
                    gridProperties: { frozenRowCount: 1 },
                  },
                },
              })),
            }),
          }
        );
        if (!batchAddRes.ok) {
          const err = await batchAddRes.text();
          throw new Error(`Gagal menambahkan sheet yang kurang: ${err}`);
        }
      }
    }

    // Ensure headers exist on all sheets without overwriting existing rows
    const headerCheckRanges = ALL_SHEETS.map((s) => encodeURIComponent(`${s}!A1:Z1`)).join('&ranges=');
    const checkRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?ranges=${headerCheckRanges}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!checkRes.ok) {
      const err = await checkRes.text();
      throw new Error(`Gagal memeriksa header sheet: ${err}`);
    }
    const checkData = await checkRes.json();
    const headerUpdates: Array<{ range: string; values: string[][] }> = [];
    (checkData.valueRanges || []).forEach(
      (vr: { range: string; values?: string[][] }, idx: number) => {
        const sheetName = ALL_SHEETS[idx];
        const firstRow = vr.values?.[0] || [];
        if (firstRow.length === 0) {
          headerUpdates.push({
            range: `${sheetName}!A1`,
            values: [SHEET_HEADERS[sheetName]],
          });
        }
      }
    );

    if (headerUpdates.length > 0) {
      const writeHeadersRes = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: headerUpdates,
          }),
        }
      );
      if (!writeHeadersRes.ok) {
        const err = await writeHeadersRes.text();
        throw new Error(`Gagal menulis header sheet: ${err}`);
      }
    }

    return spreadsheetId;
  });
}

function mapRowsToObjects<T>(headers: string[], values?: string[][]): T[] {
  if (!values || values.length <= 1) return [];
  const fileHeaders = values[0];
  return values
    .slice(1)
    .filter((row) => row.some((cell) => cell !== undefined && cell !== ''))
    .map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        const fileIdx = fileHeaders.indexOf(h);
        const colIdx = fileIdx >= 0 ? fileIdx : idx;
        obj[h] = row[colIdx] ?? '';
      });
      return obj as unknown as T;
    });
}

function objectToRow(headers: string[], obj: Record<string, unknown>): string[] {
  return headers.map((h) => {
    const val = obj[h];
    return val === undefined || val === null ? '' : String(val);
  });
}

export async function readAllDatabase(
  token: string,
  spreadsheetId: string
): Promise<DatabaseState> {
  const rangesParam = ALL_SHEETS.map((s) => `ranges=${encodeURIComponent(`${s}!A:Z`)}`).join('&');
  const res = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${rangesParam}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal membaca database Google Sheets: ${err}`);
  }
  const data = await res.json();
  const valueRanges: Array<{ values?: string[][] }> = data.valueRanges || [];

  const getTable = <T>(sheetName: SheetName): T[] => {
    const idx = ALL_SHEETS.indexOf(sheetName);
    return mapRowsToObjects<T>(SHEET_HEADERS[sheetName], valueRanges[idx]?.values);
  };

  return {
    users: getTable('USERS'),
    identitasLembaga: getTable('IDENTITAS_LEMBAGA'),
    pesertaDidik: getTable('PESERTA_DIDIK'),
    tutor: getTable('TUTOR'),
    rombel: getTable('ROMBEL'),
    tahunPelajaran: getTable('TAHUN_PELAJARAN'),
    mataPelajaran: getTable('MATA_PELAJARAN'),
    kurikulum: getTable('KURIKULUM'),
    penugasanTutor: getTable('PENUGASAN_TUTOR'),
    penilaian: getTable('PENILAIAN'),
    rekapNilai: getTable('REKAP_NILAI'),
    kehadiran: getTable('KEHADIRAN'),
    catatanWali: getTable('CATATAN_WALI'),
    kokurikuler: getTable('KOKURIKULER'),
    nilaiKokurikuler: getTable('NILAI_KOKURIKULER'),
    rapor: getTable('RAPOR'),
    pengaturan: getTable('PENGATURAN'),
    logAktivitas: getTable('LOG_AKTIVITAS'),
  };
}

export async function appendSheetRow(
  token: string,
  spreadsheetId: string,
  sheetName: SheetName,
  record: Record<string, unknown>
): Promise<void> {
  return withWriteLock(async () => {
    const row = objectToRow(SHEET_HEADERS[sheetName], record);
    const res = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${sheetName}!A1`
      )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [row] }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gagal menambah data pada sheet ${sheetName}: ${err}`);
    }
  });
}

export async function upsertSheetRowById(
  token: string,
  spreadsheetId: string,
  sheetName: SheetName,
  idColumn: string,
  idValue: string,
  record: Record<string, unknown>
): Promise<void> {
  return withWriteLock(async () => {
    const readRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${sheetName}!A:Z`
      )}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!readRes.ok) {
      const err = await readRes.text();
      throw new Error(`Gagal memeriksa baris pada ${sheetName}: ${err}`);
    }
    const readData = await readRes.json();
    const values: string[][] = readData.values || [];
    const headers = values[0] || SHEET_HEADERS[sheetName];
    const idColIndex = headers.indexOf(idColumn);
    const rowIndex = values.findIndex((row, idx) => idx > 0 && row[idColIndex] === idValue);
    const rowValues = objectToRow(SHEET_HEADERS[sheetName], record);

    if (rowIndex >= 0) {
      const rowNumber = rowIndex + 1;
      const updateRes = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
          `${sheetName}!A${rowNumber}`
        )}?valueInputOption=RAW`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [rowValues] }),
        }
      );
      if (!updateRes.ok) {
        const err = await updateRes.text();
        throw new Error(`Gagal memperbarui data pada ${sheetName}: ${err}`);
      }
    } else {
      const appendRes = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
          `${sheetName}!A1`
        )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [rowValues] }),
        }
      );
      if (!appendRes.ok) {
        const err = await appendRes.text();
        throw new Error(`Gagal menyimpan data baru pada ${sheetName}: ${err}`);
      }
    }
  });
}

export async function upsertSheetRowsBatch(
  token: string,
  spreadsheetId: string,
  sheetName: SheetName,
  idColumn: string,
  records: Array<Record<string, unknown>>
): Promise<void> {
  if (records.length === 0) return;
  return withWriteLock(async () => {
    const readRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
        `${sheetName}!A:Z`
      )}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!readRes.ok) {
      const err = await readRes.text();
      throw new Error(`Gagal membaca ${sheetName}: ${err}`);
    }
    const readData = await readRes.json();
    const values: string[][] = readData.values || [];
    const headers = values[0] || SHEET_HEADERS[sheetName];
    const idColIndex = headers.indexOf(idColumn);

    const existingRowMap = new Map<string, number>();
    values.forEach((row, idx) => {
      if (idx > 0 && row[idColIndex]) {
        existingRowMap.set(row[idColIndex], idx + 1);
      }
    });

    const updates: Array<{ range: string; values: string[][] }> = [];
    const appends: string[][] = [];

    for (const rec of records) {
      const idVal = String(rec[idColumn] || '');
      const rowValues = objectToRow(SHEET_HEADERS[sheetName], rec);
      const existingRowNum = existingRowMap.get(idVal);
      if (existingRowNum) {
        updates.push({
          range: `${sheetName}!A${existingRowNum}`,
          values: [rowValues],
        });
      } else {
        appends.push(rowValues);
      }
    }

    if (updates.length > 0) {
      const res = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: updates,
          }),
        }
      );
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Gagal batch update ${sheetName}: ${err}`);
      }
    }

    if (appends.length > 0) {
      const res = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
          `${sheetName}!A1`
        )}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: appends }),
        }
      );
      if (!res.ok) {
        const err = await res.text();
        throw new Error(`Gagal batch append ${sheetName}: ${err}`);
      }
    }
  });
}

export async function deleteSheetRowById(
  token: string,
  spreadsheetId: string,
  sheetName: SheetName,
  idColumn: string,
  idValue: string
): Promise<void> {
  return withWriteLock(async () => {
    const [metaRes, valRes] = await Promise.all([
      fetch(
        `${SHEETS_API}/${encodeURIComponent(
          spreadsheetId
        )}?fields=sheets.properties(sheetId,title)`,
        { headers: { Authorization: `Bearer ${token}` } }
      ),
      fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
          `${sheetName}!A:Z`
        )}`,
        { headers: { Authorization: `Bearer ${token}` } }
      ),
    ]);

    if (!metaRes.ok || !valRes.ok) {
      throw new Error(`Gagal menyiapkan penghapusan data pada ${sheetName}.`);
    }

    const meta = await metaRes.json();
    const sheetMeta = (meta.sheets || []).find(
      (s: { properties: { title: string; sheetId: number } }) =>
        s.properties.title === sheetName
    );
    if (!sheetMeta) {
      throw new Error(`Sheet ${sheetName} tidak ditemukan.`);
    }

    const valData = await valRes.json();
    const values: string[][] = valData.values || [];
    const headers = values[0] || SHEET_HEADERS[sheetName];
    const idColIndex = headers.indexOf(idColumn);
    const rowIndex = values.findIndex((row, idx) => idx > 0 && row[idColIndex] === idValue);

    if (rowIndex < 1) {
      return;
    }

    const delRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [
            {
              deleteDimension: {
                range: {
                  sheetId: sheetMeta.properties.sheetId,
                  dimension: 'ROWS',
                  startIndex: rowIndex,
                  endIndex: rowIndex + 1,
                },
              },
            },
          ],
        }),
      }
    );
    if (!delRes.ok) {
      const err = await delRes.text();
      throw new Error(`Gagal menghapus baris pada ${sheetName}: ${err}`);
    }
  });
}

export async function replaceIdentitasLembagaRow(
  token: string,
  spreadsheetId: string,
  record: Record<string, unknown>
): Promise<void> {
  return withWriteLock(async () => {
    const rowValues = objectToRow(SHEET_HEADERS.IDENTITAS_LEMBAGA, record);
    const res = await fetch(
      `${SHEETS_API}/${encodeURIComponent(
        spreadsheetId
      )}/values/${encodeURIComponent('IDENTITAS_LEMBAGA!A2')}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [rowValues] }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Gagal memperbarui Identitas Lembaga: ${err}`);
    }
  });
}

export async function restoreFullDatabaseFromSnapshot(
  token: string,
  spreadsheetId: string,
  snapshot: DatabaseState
): Promise<void> {
  return withWriteLock(async () => {
    const mapping: Array<{ sheet: SheetName; rows: unknown[] }> = [
      { sheet: 'USERS', rows: snapshot.users || [] },
      { sheet: 'IDENTITAS_LEMBAGA', rows: snapshot.identitasLembaga || [] },
      { sheet: 'PESERTA_DIDIK', rows: snapshot.pesertaDidik || [] },
      { sheet: 'TUTOR', rows: snapshot.tutor || [] },
      { sheet: 'ROMBEL', rows: snapshot.rombel || [] },
      { sheet: 'TAHUN_PELAJARAN', rows: snapshot.tahunPelajaran || [] },
      { sheet: 'MATA_PELAJARAN', rows: snapshot.mataPelajaran || [] },
      { sheet: 'KURIKULUM', rows: snapshot.kurikulum || [] },
      { sheet: 'PENUGASAN_TUTOR', rows: snapshot.penugasanTutor || [] },
      { sheet: 'PENILAIAN', rows: snapshot.penilaian || [] },
      { sheet: 'REKAP_NILAI', rows: snapshot.rekapNilai || [] },
      { sheet: 'KEHADIRAN', rows: snapshot.kehadiran || [] },
      { sheet: 'CATATAN_WALI', rows: snapshot.catatanWali || [] },
      { sheet: 'KOKURIKULER', rows: snapshot.kokurikuler || [] },
      { sheet: 'NILAI_KOKURIKULER', rows: snapshot.nilaiKokurikuler || [] },
      { sheet: 'RAPOR', rows: snapshot.rapor || [] },
      { sheet: 'PENGATURAN', rows: snapshot.pengaturan || [] },
      { sheet: 'LOG_AKTIVITAS', rows: snapshot.logAktivitas || [] },
    ];

    const clearRanges = mapping.map((m) => `${m.sheet}!A2:Z`);
    const clearRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ranges: clearRanges }),
      }
    );
    if (!clearRes.ok) {
      const err = await clearRes.text();
      throw new Error(`Gagal membersihkan data sebelum pemulihan: ${err}`);
    }

    const dataPayload = mapping
      .filter((m) => m.rows.length > 0)
      .map((m) => ({
        range: `${m.sheet}!A2`,
        values: m.rows.map((r) =>
          objectToRow(SHEET_HEADERS[m.sheet], r as Record<string, unknown>)
        ),
      }));

    if (dataPayload.length > 0) {
      const writeRes = await fetch(
        `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'RAW',
            data: dataPayload,
          }),
        }
      );
      if (!writeRes.ok) {
        const err = await writeRes.text();
        throw new Error(`Gagal memulihkan data ke Google Sheets: ${err}`);
      }
    }
  });
}
