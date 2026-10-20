import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {zipSync,strToU8} from 'fflate';
import * as XLSX from 'xlsx';

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('parseflow.lang','en'));await page.goto('/');await expect(page.getByRole('heading',{name:'Disha Pro Studio',exact:true})).toBeVisible();await expect(page.locator('html')).toHaveAttribute('lang','en');});
test('typing, operation history, keyboard redo, local studio preview and stale apply',async({page})=>{
  const editor=page.getByRole('textbox',{name:'Editing workspace'});
  await editor.fill('Hello document. The project ships locally. مرحبا من ديشا.');
  await expect(page.getByRole('button',{name:'Undo',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(editor).toHaveValue('');
  await page.getByRole('button',{name:'Redo',exact:true}).click();await expect(editor).toHaveValue(/Hello document/);
  await page.getByRole('button',{name:'UPPERCASE',exact:true}).click();await expect(editor).toHaveValue(/HELLO DOCUMENT/);
  await editor.fill('Manual edit after operation');await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(editor).toHaveValue(/HELLO DOCUMENT/);
  await page.getByRole('tab',{name:'Prompt Studio'}).click();
  const sent:string[]=[];page.on('request',r=>{if(r.method()==='POST'||new URL(r.url()).origin!=='http://localhost:5173')sent.push(r.url());});
  await page.getByRole('button',{name:'Generate preview'}).click();await expect(page.getByRole('textbox',{name:'Output preview'})).toHaveValue(/HELLO DOCUMENT/);
  await expect(page.getByText('No input clipped',{exact:false})).toBeVisible();expect(sent).toEqual([]);
  await page.getByRole('button',{name:'Apply to editor'}).click();await page.getByRole('button',{name:'Undo',exact:true}).click();
  await editor.fill('Document changed');await expect(page.getByRole('button',{name:'Apply to editor'})).toBeDisabled();
  await page.getByRole('button',{name:'Disha Pro Studio',exact:false}).first().click();await expect(editor).toHaveValue('Document changed');
});
test('hostile regex can be cancelled, counted searches stay off the UI thread',async({page})=>{
  const editor=page.getByRole('textbox',{name:'Editing workspace'});await editor.fill('a'.repeat(50000)+'!');
  await page.getByRole('tab',{name:'Search & extract'}).click();
  await page.getByLabel('Find',{exact:true}).fill('(a+)+$');await page.getByLabel('Regex',{exact:true}).check();
  await page.getByRole('button',{name:'Replace all',exact:true}).click();
  await page.getByRole('button',{name:'Cancel task',exact:true}).click();await expect(page.getByRole('status').first()).toContainText('cancelled');
  await editor.fill('Editor remains usable');await expect(editor).toHaveValue('Editor remains usable');
  await page.getByLabel('Find',{exact:true}).fill('Editor');await page.getByLabel('Regex',{exact:true}).uncheck();
  await expect(page.getByText('1 matches',{exact:true})).toBeVisible();
});
test('worker timeout, abort, unavailable Worker and stale jobs have safe failures',async({page})=>{
  const result=await page.evaluate(async()=>{
    // @ts-expect-error Vite serves source modules for development-only tests.
    const {runJob}=await import('/lib/workers/client.ts');
    const results:string[]=[];
    try{await runJob('count',{text:'a'.repeat(100000)+'!',query:'(a+)+$',options:{regex:true,caseSensitive:true,arabic:false}},{timeout:300});}catch(e){results.push((e as Error).message);}
    const c=new AbortController();const pending=runJob('count',{text:'a'.repeat(100000)+'!',query:'(a+)+$',options:{regex:true,caseSensitive:true,arabic:false}},{signal:c.signal});c.abort();try{await pending;}catch(e){results.push((e as Error).name);}
    const original=window.Worker;Object.defineProperty(window,'Worker',{value:undefined,configurable:true});try{await runJob('stats',{text:'one'});}catch(e){results.push((e as Error).message);}finally{Object.defineProperty(window,'Worker',{value:original,configurable:true});}
    return results;
  });expect(result).toEqual(['taskTimeout','AbortError','workerUnavailable']);
});
test('file picker formats, repeat selection, errors and legacy-session restore undo',async({page})=>{
  const input=page.locator('input[type=file][multiple]');
  await expect(input).toHaveAttribute('accept',/\.xls/);
  const file={name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('مرحبا من الملف')};
  await input.setInputFiles(file);const editor=page.getByRole('textbox',{name:'Editing workspace'});await expect(editor).toHaveValue('مرحبا من الملف');
  await input.setInputFiles(file);await expect(editor).toHaveValue('مرحبا من الملف\n\nمرحبا من الملف');
  await input.setInputFiles({name:'fake.webp',mimeType:'image/webp',buffer:Buffer.from('RIFF0000WAVE')});await expect(page.getByRole('status').first()).toContainText('does not match');
  await input.setInputFiles(Array.from({length:11},(_,i)=>({...file,name:`${i}.txt`})));await expect(page.getByRole('status').first()).toContainText('Maximum 10');
  const session={app:'parseflow-session',version:1,text:'Legacy session text',name:'legacy',format:'txt',encoding:'utf-8'};
  page.on('dialog',d=>d.accept());await page.locator('input[type=file][accept=".json"]').setInputFiles({name:'session.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(session))});
  await expect(editor).toHaveValue('Legacy session text');await page.getByRole('button',{name:'Undo',exact:true}).click();await expect(editor).toHaveValue('مرحبا من الملف\n\nمرحبا من الملف');
});
test('actual Worker Office parsing, PDF signature recovery and crypto fixture',async({page})=>{
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['Arabic','Value'],['مرحبا',42]]),'Sheet');
  const files=[
    {name:'table.xls',bytes:Array.from(new Uint8Array(XLSX.write(book,{type:'array',bookType:'xls'})))},
    {name:'table.xlsx',bytes:Array.from(new Uint8Array(XLSX.write(book,{type:'array',bookType:'xlsx'})))},
    {name:'doc.docx',bytes:Array.from(zipSync({'[Content_Types].xml':strToU8('<Types/>'),'word/document.xml':strToU8('<w:document xmlns:w="urn:w"><w:p><w:r><w:t>Hello مرحبا</w:t></w:r></w:p></w:document>')}))},
  ];
  const result=await page.evaluate(async({files,legacy})=>{
    // @ts-expect-error Development module only, never added to production routes.
    const {readDocument,releaseOcr}=await import('/lib/processor.ts');
    // @ts-expect-error Development module only.
    const {cryptBytes}=await import('/lib/crypto.ts');
    const results=[];for(const f of files)results.push(await readDocument(new File([new Uint8Array(f.bytes)],f.name),'utf-8',false,()=>{}));
    const plain=await cryptBytes(new Uint8Array(legacy),'Disha-test-only-2026',false);results.push(new TextDecoder().decode(plain));await releaseOcr();return results;
  },{files,legacy:Array.from(readFileSync('tests/fixtures/legacy.enc'))});
  expect(result[0]).toContain('مرحبا');expect(result[1]).toContain('مرحبا');expect(result[2]).toBe('Hello مرحبا');expect(result[3]).toContain('legacy fixture');
});
for(const lang of ['en','ar'])for(const width of [360,390,768,1366])test(`responsive ${lang} ${width}px and 200% text sizing`,async({page})=>{
  await page.setViewportSize({width,height:900});if(lang==='ar'){await page.getByRole('button',{name:'العربية',exact:true}).click();await expect(page.locator('html')).toHaveAttribute('dir','rtl');}
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
});

test('PDF columns recovery, blank PDF and real local OCR',async({page})=>{
  test.setTimeout(120000);
  const result=await page.evaluate(async({pdf,blank})=>{
    // @ts-expect-error Development-only source module.
    const {readDocument,releaseOcr}=await import('/lib/processor.ts');
    const text=await readDocument(new File([new Uint8Array(pdf)],'recovered.txt'),'utf-8',false,()=>{});
    let blankCode='';try{await readDocument(new File([new Uint8Array(blank)],'blank.pdf'),'utf-8',false,()=>{});}catch(e){blankCode=(e as Error).message;}
    const canvas=document.createElement('canvas');canvas.width=900;canvas.height=180;const ctx=canvas.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,900,180);ctx.font='bold 70px Arial';ctx.fillStyle='black';ctx.fillText('DISHA STUDIO',40,115);
    const blob=await new Promise<Blob>(resolve=>canvas.toBlob(b=>resolve(b!),'image/png'));
    let ocr='';try{ocr=await readDocument(new File([blob],'ocr.png'),'utf-8',true,()=>{});}finally{await releaseOcr();canvas.width=canvas.height=0;}
    return {text,blankCode,ocr};
  },{pdf:Array.from(readFileSync('tests/fixtures/columns.pdf')),blank:Array.from(readFileSync('tests/fixtures/blank.pdf'))});
  expect(result.text).toBe('Left column\nLeft second line\n\nRight column\nRight second line');expect(result.blankCode).toBe('ocrRequired');expect(result.ocr).toMatch(/DISHA\s+STUDIO/i);
});

test('DOCX export roundtrip, CSV download and oversized text rejection',async({page})=>{
  const editor=page.getByRole('textbox',{name:'Editing workspace'});await editor.fill('First line\nمرحبا من ديشا');
  await editor.fill('x'.repeat(2_000_001));await expect(editor).toHaveValue('First line\nمرحبا من ديشا');await expect(page.getByRole('status').first()).toContainText('two million');
  const blobText=await page.evaluate(async()=>{
    // @ts-expect-error Development-only source module.
    const {runJob}=await import('/lib/workers/client.ts');
    // @ts-expect-error Development-only source module.
    const {readDocument}=await import('/lib/processor.ts');
    const blob=await runJob('docx',{text:'First line\nمرحبا من ديشا'});
    return await readDocument(new File([blob],'export.docx'),'utf-8',false,()=>{});
  });expect(blobText).toBe('First line\nمرحبا من ديشا');
  await editor.fill('\t=1+1\nمرحبا');await page.getByLabel('Download format').selectOption('csv');
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download file',exact:true}).click();const download=await downloadPromise;const path=await download.path();const content=readFileSync(path!,'utf8');expect(content.charCodeAt(0)).toBe(0xfeff);expect(content).toContain('"\'\t=1+1"');
});
test('large document typing benchmark',async({page},testInfo)=>{
  test.setTimeout(120000);
  const editor=page.getByRole('textbox',{name:'Editing workspace'});
  const measures=[];
  for(const length of [10000,100000,1999900]){
    console.log('BENCHMARK_START '+length);
    await editor.fill('word '.repeat(Math.ceil(length/5)).slice(0,length));
    await page.evaluate(()=>{const w=window as Window&{samples?:number[];longs?:number[]};w.samples=[];w.longs=[];const editor=document.querySelector('.editor')!;editor.addEventListener('input',()=>{const start=performance.now();requestAnimationFrame(()=>w.samples!.push(performance.now()-start));});try{new PerformanceObserver(list=>{w.longs!.push(...list.getEntries().map(e=>e.duration));}).observe({type:'longtask',buffered:false});}catch{}});
    await editor.press('End');await editor.pressSequentially('abcdefghij',{delay:30});
    const metric=await page.evaluate(()=>{const w=window as Window&{samples?:number[];longs?:number[]};const values=w.samples!.sort((a,b)=>a-b);return {p95:values[Math.floor((values.length-1)*.95)],maxLongTask:Math.max(0,...w.longs!)};});
    measures.push({length,...metric});expect(metric.p95).toBeLessThan(100);
  }
  await testInfo.attach('typing-performance.json',{body:JSON.stringify({environment:'Linux desktop Chromium; not Android',measures},null,2),contentType:'application/json'});
  console.log('TYPING_METRICS '+JSON.stringify(measures));
});


test('large document sections retain every character through editing and session export',async({page})=>{
  const editor=page.getByRole('textbox',{name:'Editing workspace'});
  const source='FIRST '+('a'.repeat(249980))+' LAST';await editor.fill(source);
  await expect(editor).toHaveValue(source.slice(0,100000));
  await page.getByRole('button',{name:'Next section',exact:true}).click();await expect(editor).toHaveValue(source.slice(100000,200000));
  await editor.press('Home');await editor.pressSequentially('EDIT');
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Save session',exact:true}).click();const download=await downloadPromise;const saved=JSON.parse(readFileSync((await download.path())!,'utf8'));
  expect(saved.text.length).toBe(source.length+4);expect(saved.text.startsWith('FIRST ')).toBeTruthy();expect(saved.text.endsWith(' LAST')).toBeTruthy();expect(saved.text).toContain('EDIT');
  await page.getByRole('button',{name:'Undo',exact:true}).click();
});
