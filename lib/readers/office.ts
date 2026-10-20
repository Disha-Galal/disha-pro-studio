import { UserError } from '../errors';
import { LIMITS } from '../limits';
import { htmlToText, tagAttrs, xmlParagraphs } from '../markup';

/** Streaming inflate checks actual expanded bytes, in addition to central-directory budgets. */
export async function unpack(data: ArrayBuffer): Promise<Record<string, Uint8Array>> {
  const { Unzip, UnzipInflate } = await import('fflate');
  const { inspectZip } = await import('../validate');
  inspectZip(data);
  const result: Record<string, Uint8Array> = Object.create(null);
  let actual = 0, entries = 0;
  const unzip = new Unzip(file => {
    if (++entries > LIMITS.archiveEntries) throw new UserError('archiveLimit');
    const chunks: Uint8Array[] = [];
    let size = 0;
    file.ondata = (error, chunk, final) => {
      if (error) throw new UserError('fileMismatch');
      actual += chunk.length; size += chunk.length;
      if (actual > LIMITS.archiveBytes) throw new UserError('archiveLimit');
      chunks.push(chunk);
      if(final) { const out=new Uint8Array(size); let offset=0; for(const c of chunks){out.set(c,offset);offset+=c.length;} result[file.name]=out; }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  const bytes = new Uint8Array(data);
  for(let i=0;i<bytes.length;i+=65536) unzip.push(bytes.subarray(i,i+65536),i+65536>=bytes.length);
  return result;
}

export async function readDocx(data: ArrayBuffer): Promise<string> {
  const zip = await unpack(data);
  const decode = new TextDecoder();
  return ['word/document.xml','word/footnotes.xml','word/endnotes.xml'].filter(k=>zip[k]).map(k=>xmlParagraphs(decode.decode(zip[k]))).filter(Boolean).join('\n\n');
}
export async function readSpreadsheet(data: ArrayBuffer): Promise<string> {
  const XLSX = await import('xlsx');
  const book = XLSX.read(data, {type:'array',cellFormula:false,cellHTML:false,sheetRows:LIMITS.sheetRows+1});
  if(book.SheetNames.length>LIMITS.sheets)throw new UserError('sheetLimit');
  let cells=0, chars=0;
  return book.SheetNames.map(name=>{
    const sheet=book.Sheets[name];
    const ref=sheet['!fullref']||sheet['!ref'];
    if(ref){ const r=XLSX.utils.decode_range(ref); cells+=(r.e.r-r.s.r+1)*(r.e.c-r.s.c+1); if(r.e.r>=LIMITS.sheetRows||cells>LIMITS.cells)throw new UserError('sheetLimit'); }
    const text=name+'\n'+XLSX.utils.sheet_to_csv(sheet);
    chars+=text.length;if(chars>LIMITS.chars)throw new UserError('errFileTooLarge');return text;
  }).join('\n\n');
}

type ArchiveKind = 'pptx' | 'odt' | 'epub';

const ENTRY_FILTER: Record<ArchiveKind, RegExp> = {
  pptx: /^ppt\/slides\/slide\d+\.xml$/,
  odt: /^content\.xml$/,
  epub: /\.(xhtml|html|htm|opf)$/,
};

/** pptx (slide XML), odt (content.xml) and epub (zipped XHTML) are all zip archives of markup. */
export async function readArchive(data: ArrayBuffer, kind: ArchiveKind): Promise<string> {
  const { strFromU8 } = await import('fflate');
  const all = await unpack(data);
  const zip = Object.fromEntries(Object.entries(all).filter(([key])=>ENTRY_FILTER[kind].test(key)));
  if(kind==='odt' && strFromU8(all.mimetype).trim()!=='application/vnd.oasis.opendocument.text')throw new UserError('fileMismatch');
  if(kind==='epub' && strFromU8(all.mimetype).trim()!=='application/epub+zip')throw new UserError('fileMismatch');

  let keys = Object.keys(zip).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (kind === 'epub') keys = epubReadingOrder(zip, keys, strFromU8);

  return keys
    .map((key) => (kind === 'epub' ? htmlToText(strFromU8(zip[key])) : xmlParagraphs(strFromU8(zip[key]))))
    .join('\n\n');
}

/** Puts EPUB chapters in the order given by the .opf spine; falls back to filename order. */
function epubReadingOrder(
  zip: Record<string, Uint8Array>,
  keys: string[],
  strFromU8: (bytes: Uint8Array) => string,
): string[] {
  const opfKey = keys.find((k) => k.endsWith('.opf'));
  if (!opfKey) return keys.filter(k => !k.endsWith('.opf'));

  const opf = strFromU8(zip[opfKey]);
  const base = opfKey.slice(0, opfKey.lastIndexOf('/') + 1);

  const hrefById = new Map<string, string>();
  for (const m of opf.matchAll(/<item\b[^>]*\/?>/gi)) {
    const attrs = tagAttrs(m[0]);
    if (attrs.id && attrs.href) hrefById.set(attrs.id, attrs.href);
  }

  const resolve = (href: string | undefined): string => {
    if (!href) return '';
    let path = base;
    try {
      path += decodeURIComponent(href.split(/[?#]/)[0]);
    } catch {
      path += href.split(/[?#]/)[0];
    }
    const parts: string[] = [];
    for (const segment of path.split('/')) {
      if (segment === '..') parts.pop();
      else if (segment && segment !== '.') parts.push(segment);
    }
    return parts.join('/');
  };

  const spine = [...opf.matchAll(/<itemref\b[^>]*\/?>/gi)]
    .map((m) => resolve(hrefById.get(tagAttrs(m[0]).idref ?? '')))
    .filter((path) => zip[path]);

  return (spine.length ? spine : keys).filter((k) => !k.endsWith('.opf'));
}
