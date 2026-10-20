import { LIMITS, IMAGE_EXTENSIONS, TEXT_EXTENSIONS } from './limits';
import { UserError } from './errors';

export const ACCEPTED_EXTENSIONS = [...TEXT_EXTENSIONS, ...IMAGE_EXTENSIONS, 'pdf', 'docx', 'xlsx', 'xls', 'pptx', 'odt', 'epub'];
export const ACCEPT_ATTRIBUTE = ACCEPTED_EXTENSIONS.map(ext => `.${ext}`).join(',');
export const MAX_FILES = LIMITS.batchFiles;
export type Classification = { extension: string; warnings: string[] };
const starts = (b: Uint8Array, sig: number[]) => sig.every((n, i) => b[i] === n);

/** Read bounded ZIP central directory before allocating decompressed content. ZIP64/encryption unsupported. */
export function inspectZip(data: ArrayBuffer): Set<string> {
  const view = new DataView(data);
  let end = data.byteLength - 22;
  const min = Math.max(0, data.byteLength - 65557);
  while (end >= min && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < min || end + 22 + view.getUint16(end + 20, true) !== data.byteLength) throw new UserError('fileMismatch');
  const count = view.getUint16(end + 10, true), offset = view.getUint32(end + 16, true);
  if (count > LIMITS.archiveEntries || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new UserError('archiveLimit');
  if (offset + view.getUint32(end + 12, true) > end) throw new UserError('fileMismatch');
  const names = new Set<string>();
  let pos = offset, total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || view.getUint32(pos, true) !== 0x02014b50) throw new UserError('fileMismatch');
    const length = view.getUint16(pos + 28, true), extra = view.getUint16(pos + 30, true), comment = view.getUint16(pos + 32, true);
    if (pos + 46 + length + extra + comment > end || view.getUint16(pos + 8, true) & 1) throw new UserError('fileMismatch');
    total += view.getUint32(pos + 24, true);
    if (total > LIMITS.archiveBytes) throw new UserError('archiveLimit');
    const name = new TextDecoder().decode(new Uint8Array(data, pos + 46, length));
    if (names.has(name) || name.split('/').includes('..') || name.startsWith('/')) throw new UserError('fileMismatch');
    names.add(name);
    pos += 46 + length + extra + comment;
  }
  if (pos !== offset + view.getUint32(end + 12, true)) throw new UserError('fileMismatch');
  return names;
}

export function classifyBytes(name: string, data: ArrayBuffer): Classification {
  const declared = name.split('.').pop()?.toLowerCase() || '';
  if (!ACCEPTED_EXTENSIONS.includes(declared)) throw new UserError('unsupportedFile');
  if (!data.byteLength) throw new UserError('emptyFile');
  if (data.byteLength > LIMITS.fileBytes) throw new UserError('fileSize');
  const b = new Uint8Array(data);
  if (starts(b, [37,80,68,70,45])) return { extension: 'pdf', warnings: declared === 'pdf' ? [] : ['pdfRecovered'] };
  const zipKinds = ['docx','xlsx','pptx','odt','epub'];
  const zip = starts(b, [80,75,3,4]);
  const image = starts(b,[137,80,78,71,13,10,26,10]) ? 'png' : starts(b,[255,216,255]) ? 'jpeg' :
    starts(b,[82,73,70,70]) && new TextDecoder().decode(b.slice(8,12)) === 'WEBP' ? 'webp' : '';
  if (IMAGE_EXTENSIONS.includes(declared)) {
    if (image !== (declared === 'jpg' ? 'jpeg' : declared)) throw new UserError('fileMismatch');
  } else if (zipKinds.includes(declared)) {
    if (!zip) throw new UserError('fileMismatch');
    const names = inspectZip(data);
    const valid = declared === 'docx' ? names.has('word/document.xml') && names.has('[Content_Types].xml') :
      declared === 'xlsx' ? names.has('xl/workbook.xml') && names.has('[Content_Types].xml') :
      declared === 'pptx' ? names.has('ppt/presentation.xml') && names.has('[Content_Types].xml') :
      declared === 'odt' ? names.has('mimetype') && names.has('content.xml') : names.has('mimetype') && names.has('META-INF/container.xml');
    if (!valid) throw new UserError('fileMismatch');
  } else if (declared === 'xls') {
    if (!starts(b,[208,207,17,224,161,177,26,225])) throw new UserError('fileMismatch');
  } else if (declared === 'pdf' || zip || image || starts(b,[77,90]) || starts(b,[127,69,76,70])) throw new UserError('fileMismatch');
  return { extension: declared, warnings: [] };
}

export async function validateFile(file: File) {
  try { return { ok: true as const, ...classifyBytes(file.name, await file.arrayBuffer()) }; }
  catch (e) { return { ok: false as const, reason: e instanceof Error ? e.message : 'fileMismatch' }; }
}
