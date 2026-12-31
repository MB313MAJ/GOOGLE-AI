export type SupportedDocKind = 'pdf' | 'docx' | 'xlsx' | 'pptx';

export interface DocFormatMeta {
  kind: SupportedDocKind;
  extension: string;
  mimeType: string;
  labelAr: string;
}

export const SUPPORTED_DOC_FORMATS: readonly DocFormatMeta[] = [
  {
    kind: 'pdf',
    extension: '.pdf',
    mimeType: 'application/pdf',
    labelAr: 'PDF',
  },
  {
    kind: 'docx',
    extension: '.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    labelAr: 'Word',
  },
  {
    kind: 'xlsx',
    extension: '.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    labelAr: 'Excel',
  },
  {
    kind: 'pptx',
    extension: '.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    labelAr: 'PowerPoint',
  },
];

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024; // 25 MB

export function resolveDocumentFormat(
  filename: string,
  providedMime?: string
): DocFormatMeta | null {
  const lowerName = (filename || '').trim().toLowerCase();
  const lowerMime = (providedMime || '').trim().toLowerCase();

  for (const fmt of SUPPORTED_DOC_FORMATS) {
    if (lowerName.endsWith(fmt.extension)) {
      return fmt;
    }
  }
  for (const fmt of SUPPORTED_DOC_FORMATS) {
    if (lowerMime === fmt.mimeType) {
      return fmt;
    }
  }
  return null;
}

export function validateDocumentFile(file: {
  name: string;
  size: number;
  type?: string;
}): { ok: true; format: DocFormatMeta } | { ok: false; error: string } {
  const format = resolveDocumentFormat(file.name, file.type);
  if (!format) {
    return {
      ok: false,
      error: 'نوع الملف غير مدعوم. يرجى رفع ملف PDF أو Word (.docx) أو Excel (.xlsx) أو PowerPoint (.pptx).',
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: 'الملف المحدد فارغ. يرجى اختيار ملف صالح يحتوي على بيانات.',
    };
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return {
      ok: false,
      error: 'حجم الملف يتجاوز الحد الأقصى المسموح به (25 ميجابايت).',
    };
  }
  return { ok: true, format };
}

export function normalizeMediaMimeType(mime: string, fallback: string): string {
  const m = (mime || '').trim().toLowerCase();
  if (m === 'audio/mp3') return 'audio/mpeg';
  if (m === 'audio/x-wav' || m === 'audio/wave') return 'audio/wav';
  if (m === 'image/jpg') return 'image/jpeg';
  return m || fallback;
}
