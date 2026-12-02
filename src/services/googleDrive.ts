import { DriveFolders } from '../types/erapor';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const ROOT_FOLDER_NAME = 'E-RAPOR SKB GIANYAR';

export const SUBFOLDER_MAP: Array<{ key: keyof Omit<DriveFolders, 'rootId'>; name: string }> = [
  { key: 'logoLembagaId', name: '01_LOGO_LEMBAGA' },
  { key: 'fotoPesertaDidikId', name: '02_FOTO_PESERTA_DIDIK' },
  { key: 'fotoTutorId', name: '03_FOTO_TUTOR' },
  { key: 'tandaTanganId', name: '04_TANDA_TANGAN' },
  { key: 'dokumenPesertaDidikId', name: '05_DOKUMEN_PESERTA_DIDIK' },
  { key: 'raporPdfId', name: '06_RAPOR_PDF' },
  { key: 'backupId', name: '07_BACKUP' },
];

async function findFolderByName(
  token: string,
  name: string,
  parentId?: string
): Promise<string | null> {
  const escaped = name.replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : '';
  const q = `name = '${escaped}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=10`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal mencari folder Drive (${name}): ${err}`);
  }
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    body.parents = [parentId];
  }
  const res = await fetch(`${DRIVE_API}/files?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal membuat folder Drive (${name}): ${err}`);
  }
  const data = await res.json();
  return data.id;
}

export async function setupDriveFolders(token: string): Promise<DriveFolders> {
  let rootId = await findFolderByName(token, ROOT_FOLDER_NAME);
  if (!rootId) {
    rootId = await createFolder(token, ROOT_FOLDER_NAME);
  }

  const result: Partial<DriveFolders> = { rootId };
  for (const sub of SUBFOLDER_MAP) {
    let subId = await findFolderByName(token, sub.name, rootId);
    if (!subId) {
      subId = await createFolder(token, sub.name, rootId);
    }
    result[sub.key] = subId;
  }

  return result as DriveFolders;
}

export async function uploadBlobToDrive(
  token: string,
  folderId: string,
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, fileName);

  const res = await fetch(
    `${UPLOAD_API}/files?uploadType=multipart&fields=id,name,webViewLink`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal mengunggah berkas ke Google Drive: ${err}`);
  }
  return res.json();
}

export async function fetchDriveFileBlob(token: string, fileId: string): Promise<Blob> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Gagal memuat berkas Drive (${fileId})`);
  }
  return res.blob();
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  createdTime?: string;
  size?: string;
  webViewLink?: string;
}

export async function listDriveFilesInFolder(
  token: string,
  folderId: string
): Promise<DriveFileSummary[]> {
  const q = `'${folderId}' in parents and trashed = false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,mimeType,createdTime,size,webViewLink)&orderBy=createdTime desc&pageSize=100`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gagal membaca daftar berkas folder Drive: ${err}`);
  }
  const data = await res.json();
  return data.files || [];
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) {
    const err = await res.text();
    throw new Error(`Gagal menghapus berkas Drive: ${err}`);
  }
}

export async function downloadDriveTextFile(token: string, fileId: string): Promise<string> {
  const blob = await fetchDriveFileBlob(token, fileId);
  return blob.text();
}
