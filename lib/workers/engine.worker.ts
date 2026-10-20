import { findCount, replaceInText, statistics, transform } from '../text-tools';
import { localStudio } from '../ai/local';
import type { Inputs, Request, Response } from './protocol';
import { readPlainText } from '../readers/text';
import { readArchive, readDocx, readSpreadsheet } from '../readers/office';
import { LIMITS } from '../limits';
import { UserError } from '../errors';
import {itemsToBoxes,layoutPage} from '../pdf-layout';

self.onmessage = async ({data:job}: MessageEvent<Request>) => {
  const {jobId,revision,kind}=job;
  try {
    let result: unknown;
    switch(kind){
      case 'pdfLayout': {const i=job.input as Inputs['pdfLayout'];result=layoutPage(itemsToBoxes(i.items,i.viewport));break;}
      case 'docx': {const {text}=job.input as Inputs['docx'];const {Document,Packer,Paragraph,TextRun}=await import('docx');
        result=await Packer.toBlob(new Document({sections:[{children:text.split('\n').map(t=>new Paragraph({bidirectional:/[\u0600-\u06ff]/.test(t),children:[new TextRun({text:t,rightToLeft:/[\u0600-\u06ff]/.test(t)})]}))}]}));break;}
      case 'stats': result=statistics((job.input as Inputs['stats']).text); break;
      case 'count': {const i=job.input as Inputs['count'];result=findCount(i.text,i.query,i.options);break;}
      case 'replace': {const i=job.input as Inputs['replace'];result=replaceInText(i.text,i.query,i.replacement,i.options);break;}
      case 'transform': {const i=job.input as Inputs['transform'];result=transform(i.text,i.tool);break;}
      case 'diff': {const i=job.input as Inputs['diff'];if(i.text.length>100000||i.other.length>100000)throw new UserError('compareLimit'); const {diffLines}=await import('diff');result=diffLines(i.text,i.other,{timeout:1500});if(!result)throw new UserError('comparisonTimeout');break;}
      case 'ai': {const i=job.input as Inputs['ai']; result=localStudio(i.text,i.mode,i.goal,i.hint,i.lang);break;}
      case 'parse': {
        const {data,extension,encoding}=job.input as Inputs['parse'];
        result=extension==='docx'?await readDocx(data):['xls','xlsx'].includes(extension)?await readSpreadsheet(data):['pptx','odt','epub'].includes(extension)?await readArchive(data,extension as 'pptx'|'odt'|'epub'):readPlainText(data,extension,encoding);
        if((result as string).length>LIMITS.chars)throw new UserError('errFileTooLarge');break;
      }
    }
    self.postMessage({jobId,revision,type:'result',result} satisfies Response);
  } catch(e){self.postMessage({jobId,revision,type:'error',code:e instanceof UserError?e.message:'processingFailed'} satisfies Response);}
};
