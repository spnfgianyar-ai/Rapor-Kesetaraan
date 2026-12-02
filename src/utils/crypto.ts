import { GradingFormulaConfig, KurikulumItem, Penilaian } from '../types/erapor';

export function generateId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().split('-')[0].toUpperCase()
      : Math.random().toString(36).substring(2, 10).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}-${ts}-${random}`;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export async function hashPassword(password: string): Promise<string> {
  const enc = new TextEncoder();
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$100000$${toHex(saltBytes.buffer)}$${toHex(derivedBits)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash || !storedHash.startsWith('pbkdf2_sha256$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 4) return false;
  const iterations = parseInt(parts[1], 10);
  const saltBytes = fromHex(parts[2]);
  const expectedHex = parts[3];

  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const actualHex = toHex(derivedBits);
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

export function validateUploadFile(
  file: File,
  kind: 'image' | 'pdf' | 'json'
): { valid: boolean; error?: string } {
  const maxBytes = kind === 'image' ? 5 * 1024 * 1024 : 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `Ukuran berkas melebihi batas maksimum (${kind === 'image' ? '5 MB' : '15 MB'}).`,
    };
  }
  if (kind === 'image') {
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      return {
        valid: false,
        error: 'Format gambar harus PNG, JPG/JPEG, atau WEBP.',
      };
    }
  } else if (kind === 'pdf') {
    if (file.type !== 'application/pdf') {
      return { valid: false, error: 'Format dokumen harus PDF.' };
    }
  } else if (kind === 'json') {
    if (!file.name.endsWith('.json') && file.type !== 'application/json') {
      return { valid: false, error: 'Format berkas cadangan harus JSON.' };
    }
  }
  return { valid: true };
}

export function computeFinalScore(
  assessments: Penilaian[],
  formula: GradingFormulaConfig
): number | null {
  const valid = assessments.filter((a) => !isNaN(Number(a.nilai)) && a.nilai !== '');
  if (valid.length === 0) return null;

  if (formula.metode === 'average') {
    const sum = valid.reduce((acc, item) => acc + Number(item.nilai), 0);
    return Math.round((sum / valid.length) * 10) / 10;
  }

  const groupAvg = (jenisList: string[]): number | null => {
    const filtered = valid.filter((a) => jenisList.includes(a.jenis_asesmen));
    if (filtered.length === 0) return null;
    const sum = filtered.reduce((acc, a) => acc + Number(a.nilai), 0);
    return sum / filtered.length;
  };

  const f = groupAvg(['Formatif']);
  const s = groupAvg(['Sumatif']);
  const p = groupAvg(['Penilaian Praktik']);
  const t = groupAvg(['Penugasan', 'Projek/Kokurikuler']);

  const pairs: Array<{ score: number; weight: number }> = [];
  if (f !== null && formula.bobot_formatif > 0) pairs.push({ score: f, weight: formula.bobot_formatif });
  if (s !== null && formula.bobot_sumatif > 0) pairs.push({ score: s, weight: formula.bobot_sumatif });
  if (p !== null && formula.bobot_praktik > 0) pairs.push({ score: p, weight: formula.bobot_praktik });
  if (t !== null && formula.bobot_penugasan > 0) pairs.push({ score: t, weight: formula.bobot_penugasan });

  if (pairs.length === 0) {
    const sum = valid.reduce((acc, item) => acc + Number(item.nilai), 0);
    return Math.round((sum / valid.length) * 10) / 10;
  }

  const totalWeight = pairs.reduce((acc, item) => acc + item.weight, 0);
  const weightedSum = pairs.reduce((acc, item) => acc + item.score * item.weight, 0);
  return Math.round((weightedSum / totalWeight) * 10) / 10;
}

export function generateCompetencyDescription(
  studentName: string,
  assessments: Penilaian[],
  kurikulumItems: KurikulumItem[],
  kktpMinimum = 70
): string {
  const valid = assessments.filter((a) => !isNaN(Number(a.nilai)) && a.nilai !== '');
  if (valid.length === 0) {
    return '';
  }

  const tpMap = new Map<string, KurikulumItem>();
  for (const item of kurikulumItems) {
    tpMap.set(item.kurikulum_id, item);
  }

  const tpScores = new Map<string, { label: string; scores: number[] }>();
  for (const a of valid) {
    const tp = tpMap.get(a.tujuan_pembelajaran_id);
    const label = tp?.tujuan_pembelajaran || tp?.elemen || a.deskripsi || a.jenis_asesmen;
    const cleanLabel = label.trim().replace(/\.$/, '');
    if (!cleanLabel) continue;
    const key = cleanLabel.toLowerCase();
    const existing = tpScores.get(key) || { label: cleanLabel, scores: [] };
    existing.scores.push(Number(a.nilai));
    tpScores.set(key, existing);
  }

  const mastered: string[] = [];
  const needsGuidance: string[] = [];

  tpScores.forEach((entry) => {
    const avg = entry.scores.reduce((s, v) => s + v, 0) / entry.scores.length;
    if (avg >= kktpMinimum) {
      mastered.push(entry.label.charAt(0).toLowerCase() + entry.label.slice(1));
    } else {
      needsGuidance.push(entry.label.charAt(0).toLowerCase() + entry.label.slice(1));
    }
  });

  const firstName = studentName.trim() ? 'Ananda' : 'Peserta didik';
  const parts: string[] = [];

  if (mastered.length > 0) {
    const listText =
      mastered.length === 1
        ? mastered[0]
        : `${mastered.slice(0, -1).join(', ')}, serta ${mastered[mastered.length - 1]}`;
    parts.push(`${firstName} menunjukkan capaian kompetensi yang baik dalam ${listText}.`);
  }

  if (needsGuidance.length > 0) {
    const listText =
      needsGuidance.length === 1
        ? needsGuidance[0]
        : `${needsGuidance.slice(0, -1).join(', ')} dan ${needsGuidance[needsGuidance.length - 1]}`;
    parts.push(`Perlu pendampingan dan penguatan lebih lanjut dalam ${listText}.`);
  }

  if (parts.length === 0) {
    const avgAll = valid.reduce((s, a) => s + Number(a.nilai), 0) / valid.length;
    return avgAll >= kktpMinimum
      ? `${firstName} menunjukkan perkembangan kompetensi yang baik sesuai tujuan pembelajaran yang dinilai.`
      : `${firstName} memerlukan pendampingan bertahap untuk mencapai ketuntasan tujuan pembelajaran.`;
  }

  return parts.join(' ');
}

export function formatIndonesianDate(dateStr?: string): string {
  if (!dateStr) {
    return new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
