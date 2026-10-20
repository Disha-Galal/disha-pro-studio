import { UserError } from '../errors';
import { LIMITS } from '../limits';
import { fixPresentationForms } from '../text-tools';
import {runJob} from '../workers/client';
import { pushNote } from '../notes';
import { recognizeText, type ProgressFn } from './ocr';

const PDF_WORKER_SRC = '/pdf.worker.min.mjs';
const MAX_OCR_PIXELS = 16_000_000;

type PdfPage = {
  getTextContent(): Promise<{ items: unknown[] }>;
  getViewport(params: { scale: number }): { transform: number[]; width: number; height: number };
  render(params: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
  cleanup(): void;
};

/**
 * Reads a PDF's text, reconstructing reading order from run positions (handles multi-column
 * and right-to-left/Arabic layouts — see lib/pdf-layout.ts). With `ocr` on, each page is
 * rendered to a canvas and OCR'd instead, which also handles scanned (image-only) PDFs.
 */
export async function readPdf(data: ArrayBuffer, ocr: boolean, update: ProgressFn, signal?: AbortSignal): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    cMapUrl: '/cmaps/',
    cMapPacked: true,
    standardFontDataUrl: '/standard_fonts/',
  });

  const abort = () => { void task.destroy(); };
  signal?.addEventListener('abort', abort, {once:true});
  try {
    signal?.throwIfAborted();
    const pdf = await task.promise;
    const pageLimit = ocr ? LIMITS.ocrPages : LIMITS.pdfPages;
    if (pdf.numPages > pageLimit) {
      throw new UserError('pageLimit');
    }

    const pages: string[] = [];
    let chars = 0;
    const emptyPages: number[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      signal?.throwIfAborted();
      update('pdfReading');
      await new Promise(resolve => setTimeout(resolve, 0));
      const page = (await pdf.getPage(i)) as PdfPage;
      try {
        const pageText = ocr ? await ocrPage(page, update, signal) : await layoutPageText(page, signal);
        chars += pageText.length;
        if(chars > LIMITS.chars) throw new UserError('errFileTooLarge');
        if (pageText.trim()) pages.push(fixPresentationForms(pageText));
        else emptyPages.push(i);
      } finally { page.cleanup(); }
    }

    if (!pages.length) throw new UserError('ocrRequired');
    if (emptyPages.length) {
      const shown = emptyPages.slice(0, 8).join('، ') + (emptyPages.length > 8 ? '…' : '');
      pushNote('pdfEmptyPages');
      void shown;
    }
    return pages.join('\n\n');
  } finally {
    signal?.removeEventListener('abort', abort);
    await task.destroy();
  }
}

/** Text of one page in visual reading order (columns, then lines within each column). */
async function layoutPageText(page: PdfPage, signal?: AbortSignal): Promise<string> {
  const content = await page.getTextContent();
  const { transform } = page.getViewport({ scale: 1 });
  return await runJob('pdfLayout',{items:content.items,viewport:transform},{signal});
}

async function ocrPage(page: PdfPage, update: ProgressFn, signal?: AbortSignal): Promise<string> {
  const viewport = page.getViewport({ scale: 1.5 });
  if (viewport.width * viewport.height > MAX_OCR_PIXELS) {
    throw new UserError('imageLimit');
  }
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  try {
    const canvasContext = canvas.getContext('2d');
    if (!canvasContext) throw new UserError('processingFailed');
    await page.render({ canvas, canvasContext, viewport }).promise;
    return await recognizeText(canvas, update, signal);
  } finally { canvas.width = canvas.height = 0; }
}
