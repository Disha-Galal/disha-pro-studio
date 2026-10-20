import { Parser } from 'htmlparser2';
import { SaxesParser } from 'saxes';
import { UserError } from './errors';
import { LIMITS } from './limits';

/** Event parsers work in Workers and never load resources or insert source into live DOM. */
export function htmlToText(source: string): string {
  let text = '', hidden = 0;
  const skip = new Set(['script','style','noscript','iframe','object','template']);
  const block = new Set(['p','div','br','li','h1','h2','h3','h4','h5','h6','tr','section','article','blockquote','pre']);
  const parser = new Parser({
    onopentag(name) { if (skip.has(name)) hidden++; if (!hidden && name==='br') text+='\n'; },
    ontext(value) { if (!hidden) text+=value; if (text.length>LIMITS.chars) throw new UserError('errFileTooLarge'); },
    onclosetag(name) { if (skip.has(name)) hidden--; if (!hidden) { if(block.has(name)) text+='\n'; if(name==='td'||name==='th') text+='\t'; } },
  }, {decodeEntities:true});
  parser.write(source); parser.end();
  return text.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function xmlParagraphs(source: string): string {
  let text='';
  const parser = new SaxesParser();
  parser.on('doctype',()=>{throw new UserError('fileMismatch');});
  parser.on('text',value=>{text+=value;if(text.length>LIMITS.chars)throw new UserError('errFileTooLarge');});
  parser.on('cdata',value=>{text+=value;if(text.length>LIMITS.chars)throw new UserError('errFileTooLarge');});
  parser.on('opentag',tag=>{if(['tab','br'].includes(tag.name.split(':').pop()!))text+=tag.name.endsWith('tab')?'\t':'\n';});
  parser.on('closetag',tag=>{if(['p','h'].includes(tag.name.split(':').pop()!))text+='\n';});
  try { parser.write(source).close(); } catch(e) { if(e instanceof UserError)throw e;throw new UserError('fileMismatch'); }
  return text.trim();
}
export function tagAttrs(tag: string): Record<string,string> {
  const attrs: Record<string,string> = Object.create(null);
  for(const m of tag.matchAll(/([\w:.-]+)\s*=\s*(["'])([\s\S]*?)\2/g)) attrs[m[1]]=m[3].replace(/&(?:amp|quot|apos|lt|gt);/g,e=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>'}[e]!));
  return attrs;
}
