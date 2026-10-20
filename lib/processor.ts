import { UserError } from './errors';
import { exportDocument as baseExportDocument } from './export';
import { IMAGE_EXTENSIONS, LIMITS, type ExportFormat } from './limits';
import { pushNote, takeNotes } from './notes';
import { type ProgressFn, recognizeText, releaseOcr } from './readers/ocr';
import { readPdf } from './readers/pdf';
import { classifyBytes } from './validate';
import { runJob } from './workers/client';
export { cryptFile } from './crypto';
export { statistics, transform, buildRegex, findCount, replaceInText, groupSimilar } from './text-tools';
export type { FindOpts } from './text-tools';
export { releaseOcr, takeNotes };
export function exportDocument(text:string,format:string,name:string):Promise<void>{return baseExportDocument(text,format as ExportFormat,name);}

export async function readDocument(file:File,encoding:string,ocr:boolean,update:ProgressFn,signal?:AbortSignal):Promise<string>{
  if(file.size>LIMITS.fileBytes)throw new UserError('fileSize');
  signal?.throwIfAborted();
  const data=await file.arrayBuffer();
  signal?.throwIfAborted();
  const {extension,warnings}=classifyBytes(file.name,data);
  warnings.forEach(pushNote);
  let text:string;
  if(IMAGE_EXTENSIONS.includes(extension)){
    if(!ocr)throw new UserError('ocrRequired');
    const { imageDimensions } = await import('./image-dimensions');
    const {width,height}=imageDimensions(new Uint8Array(data),extension);
    if(!width||!height||width*height>LIMITS.pixels)throw new UserError('imageLimit');
    text=await recognizeText(file,update,signal);
  } else if(extension==='pdf')text=await readPdf(data,ocr,update,signal);
  else text=await runJob('parse',{data,extension,encoding},{signal});
  signal?.throwIfAborted();
  if(text.length>LIMITS.chars)throw new UserError('errFileTooLarge');
  if(!text.trim())throw new UserError('emptyDocument');
  return text;
}
