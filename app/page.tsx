'use client';

import type { Change } from 'diff';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Braces,
  Check,
  Copy,
  Download,
  Files,
  FileText,
  LockKeyhole,
  Scissors,
  Search,
  ShieldCheck,
  Undo2,
  Redo2,
  Sparkles,
  X,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { type Lang, t } from '@/lib/i18n';
import {
  cryptFile,
  type FindOpts,
  readDocument,
  exportDocument,
  releaseOcr,
  takeNotes,
} from '@/lib/processor';

import { useDocument } from '@/hooks/use-document';
import { useLanguage } from '@/hooks/use-language';
import { useWorkerValue } from '@/hooks/use-worker-value';
import { runJob } from '@/lib/workers/client';
import { LIMITS } from '@/lib/limits';
import { ACCEPT_ATTRIBUTE } from '@/lib/validate';
import { AiPanel } from '@/components/parseflow/ai-panel';

type Status = {code:string;detail?:string;count?:number};
type Item = { name: string; text: string };

const NUM_LOCALE: Record<Lang, string> = { ar: 'ar-EG', en: 'en-US' };

/** Simple globe glyph for the language switch — kept as inline SVG to avoid depending on a specific icon-set version. */
function LangIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" />
    </svg>
  );
}

/** ParseFlow brand mark: hexagon shell + three-way flow arrow, echoing the Disha Pro Studio logo. */
function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="pf-hex-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#16324a" />
          <stop offset="1" stopColor="#06111f" />
        </linearGradient>
        <linearGradient id="pf-arrow-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2f6fe4" />
          <stop offset="0.55" stopColor="#8fd9ec" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <path d="M32 2 58 17v30L32 62 6 47V17Z" fill="url(#pf-hex-g)" stroke="#22d3ee" strokeWidth="1.6" />
      <g fill="none" stroke="url(#pf-arrow-g)" strokeWidth="3.4" strokeLinecap="round">
        <path d="M15 24c4 0 6 2 9 5s5 3 8 3" />
        <path d="M15 32h17" />
        <path d="M15 40c4 0 6-2 9-5s5-3 8-3" />
      </g>
      <path d="M31 24l9 8-9 8" fill="none" stroke="url(#pf-arrow-g)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="15" cy="24" r="2.6" fill="#2f6fe4" />
      <circle cx="15" cy="32" r="2.6" fill="#c9d6e4" />
      <circle cx="15" cy="40" r="2.6" fill="#2f6fe4" />
    </svg>
  );
}

export default function Home() {
  const [lang, setLang] = useLanguage();
  const L = (key: Parameters<typeof t>[1]) => t(lang, key);
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const doc = useDocument();
  const {text, revision, current: documentRef} = doc;
  const [editorWindow,setEditorWindow]=useState({start:0,length:100000});
  const isLarge=text.length>200000;
  const requestedStart=isLarge?Math.min(editorWindow.start,Math.floor((text.length-1)/100000)*100000):0;
  const editorStart=requestedStart>0&&/[\uDC00-\uDFFF]/.test(text[requestedStart])&&/[\uD800-\uDBFF]/.test(text[requestedStart-1])?requestedStart-1:requestedStart;
  const requestedEnd=isLarge?Math.min(text.length,editorStart+editorWindow.length):text.length;
  const editorEnd=requestedEnd<text.length&&/[\uD800-\uDBFF]/.test(text[requestedEnd-1])?requestedEnd+1:requestedEnd;
  function editVisible(value:string){
    const next=text.slice(0,editorStart)+value+text.slice(editorEnd);
    if(change(next,true))setEditorWindow({start:editorStart,length:next.length>200000&&isLarge&&value.length<=120000?Math.max(1,value.length):100000});
  }
  const [files, setFiles] = useState<Item[]>([]),
    [busy, setBusy] = useState(false),
    [cancellable, setCancellable] = useState(false),
    [messages, setMessages] = useState<Status[]>([]),
    [encoding, setEncoding] = useState('utf-8'),
    [format, setFormat] = useState('txt'),
    [name, setName] = useState('disha-document'),
    [find, setFind] = useState(''),
    [replacement, setReplacement] = useState(''),
    [findOpts, setFindOpts] = useState<FindOpts>({ regex: false, caseSensitive: false, arabic: true }),
    [other, setOther] = useState(''),
    [ocr, setOcr] = useState(false),
    [password, setPassword] = useState(''),
    [cryptoFile, setCryptoFile] = useState<File | null>(null),
    [diff, setDiff] = useState<Change[]>([]),
    [similarReport, setSimilarReport] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const sessionPicker = useRef<HTMLInputElement>(null);
  const importPanel = useRef<HTMLDetailsElement>(null);
  useEffect(()=>{if(window.matchMedia('(max-width: 680px)').matches&&importPanel.current)importPanel.current.open=false;},[]);
  const activeTask = useRef<AbortController | null>(null);
  const savedRevision = useRef(0);
  const statsInput = useMemo(()=>({text}),[text]);
  const countInput = useMemo(()=>({text,query:find,options:findOpts}),[text,find,findOpts]);
  const stats = useWorkerValue('stats',statsInput,revision,{words:0,chars:0,lines:0,minutes:0,top:[]});
  const matchCount = useWorkerValue('count',countInput,revision,0);
  function setMessage(code:string){setMessages([{code}]);}
  function showError(error:unknown){
    setMessage(error instanceof Error && error.name==='AbortError' ? 'cancelled' : error instanceof Error && error.name==='UserError' ? error.message : 'processingFailed');
  }
  function change(next:string,typing=false,expectedRevision?:number){
    if(!doc.commit(next,typing,expectedRevision)){setMessage(next.length>LIMITS.chars?'errFileTooLarge':'staleResult');return false;}return true;
  }
  useEffect(()=>{
    const beforeUnload=(event:BeforeUnloadEvent)=>{if(documentRef.current.text && documentRef.current.revision!==savedRevision.current){event.preventDefault();event.returnValue='';}};
    window.addEventListener('beforeunload',beforeUnload);
    return ()=>window.removeEventListener('beforeunload',beforeUnload);
  },[documentRef]);
  useEffect(()=>()=>{activeTask.current?.abort();void releaseOcr();},[]);

  async function perform(work:(signal:AbortSignal,at:number)=>Promise<void>){
    if(activeTask.current)return;
    const controller=new AbortController();activeTask.current=controller;setBusy(true);setCancellable(true);
    const at=doc.current.current.revision;
    try{await work(controller.signal,at);}catch(e){showError(e);}finally{
      if(activeTask.current===controller){activeTask.current=null;setBusy(false);setCancellable(false);}
    }
  }
  async function load(list:FileList|null){
    if(!list||activeTask.current||busy)return;
    const selected=Array.from(list);
    if(picker.current)picker.current.value='';
    if(selected.length>LIMITS.batchFiles){setMessage('errMaxFiles');return;}
    if(selected.reduce((n,f)=>n+f.size,0)>LIMITS.batchBytes){setMessage('batchLimit');return;}
    await perform(async(signal,at)=>{
      setMessage('loadingFiles');takeNotes();
      const result:Item[]=[],errors:Status[]=[];
      try{
        for(const file of selected){
          signal.throwIfAborted();
          try{const fileText=await readDocument(file,encoding,ocr,setMessage,signal);result.push({name:file.name,text:fileText});}
          catch(e){if(signal.aborted)throw e;errors.push({code:e instanceof Error&&e.name==='UserError'?e.message:'processingFailed',detail:file.name});}
        }
        signal.throwIfAborted();
        const merged=[text,...result.map(f=>f.text)].filter(Boolean).join('\n\n');
        if(merged.length>LIMITS.chars){setMessage('errFileTooLarge');return;}
        setFiles(old=>[...old,...result].slice(-20));
        if(result.length){if(!change(merged,false,at))return;setName(result[0].name.replace(/\.[^.]+$/,''));}
        setMessages([{code:'filesReadMsg',count:result.length},...errors,...takeNotes().map(code=>({code}))]);
      }finally{await releaseOcr();}
    });
  }
  function cancelTask(){activeTask.current?.abort();setMessage('cancelled');}

  async function runExport() {
    const at=doc.current.current.revision;
    setBusy(true);
    try {
      await exportDocument(text, format, name);
      savedRevision.current=at;
      setMessage(format === 'pdf' ? 'pdfHint' : 'exportReady');
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  async function cryptoAction(mode: boolean) {
    if (!cryptoFile) return;
    setBusy(true);
    try {
      await cryptFile(cryptoFile, password, mode);
      setMessage('cryptoDone');
      setPassword('');
    } catch {
      setMessage('cryptoFail');
    } finally {
      setBusy(false);
    }
  }

  function saveSession() {
    const blob = new Blob(
      [JSON.stringify({ app: 'disha-pro-session', version: 1, text, name, format, encoding }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'disha-pro-session.json';
    savedRevision.current=doc.current.current.revision;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    setMessage('sessionSaved');
  }

  async function restoreSession(file: File | undefined) {
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw Error();
      const d = JSON.parse(await file.text());
      if (
        (d.app !== 'parseflow-session' && d.app !== 'disha-pro-session') ||
        d.version !== 1 ||
        typeof d.text !== 'string' ||
        d.text.length > 2_000_000 ||
        typeof d.name !== 'string' ||
        d.name.length > 200 ||
        !['txt', 'pdf', 'docx', 'md', 'html', 'json', 'csv'].includes(d.format) ||
        !['utf-8', 'windows-1256', 'utf-16le', 'iso-8859-6'].includes(d.encoding)
      )
        throw Error();
      if(text&&!window.confirm(L('replaceConfirm')))return;
      change(d.text);
      setName(d.name);
      setFormat(d.format);
      setEncoding(d.encoding);
      setMessage('sessionRestored');
    } catch {
      setMessage('sessionInvalid');
    } finally {
      if (sessionPicker.current) sessionPicker.current.value = '';
    }
  }

  async function runReplaceAll(){await perform(async(signal,at)=>{
    const result=await runJob('replace',{text,query:find,replacement,options:findOpts},{signal,revision:at});
    if(change(result.text,false,at))setMessages([{code:'matchesWord',count:result.count}]);
  });}
  async function runTransform(tool:string){await perform(async(signal,at)=>{
    const result=await runJob('transform',{text,tool},{signal,revision:at});
    if(doc.current.current.revision!==at){setMessage('staleResult');return;}
    if(tool==='similar')setSimilarReport(result);else if(change(result,false,at))setMessage('modifiedMsg');
  });}
  async function runCompare(){await perform(async(signal,at)=>{
    const result=await runJob('diff',{text,other},{signal,revision:at});
    if(doc.current.current.revision===at)setDiff(result);else setMessage('staleResult');
  });}

  const CLEAN_TOOLS: [string, string][] = [
    ['clean', L('toolClean')],
    ['empty', L('toolEmpty')],
    ['dedupe', L('toolDedupe')],
    ['dedupe-smart', L('toolDedupeSmart')],
    ['sort', L('toolSort')],
    ['reverse', L('toolReverse')],
    ['presentation', L('toolPresentation')],
    ['arabic', L('toolArabic')],
    ['unify', L('toolUnify')],
    ['digits-en', L('toolDigitsEn')],
    ['digits-ar', L('toolDigitsAr')],
    ['upper', L('toolUpper')],
    ['lower', L('toolLower')],
  ];
  const EXTRACT_TOOLS: [string, string][] = [
    ['links', L('extractLinks')],
    ['emails', L('extractEmails')],
    ['phones', L('extractPhones')],
  ];

  const busyDisabled = busy;

  return (
    <div dir={dir}>
      <header>
        <button type="button" className="brand" onClick={()=>document.querySelector('.editor')?.scrollIntoView({block:'center'})}>
          <span className="brand-icon">
            <BrandMark />
          </span>
          <span>
            <span className="brand-name">
              Disha <b>Pro Studio</b>
            </span>
            <small>{L('brandTagline')}</small>
          </span>
        </button>
        <div className="private">
          <ShieldCheck size={17} /> {L('privacyBadge')}
        </div>
        <button type="button" className="lang-toggle" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}>
          <LangIcon /> {L('langSwitch')}
        </button>
        <span className="version">{L('version')}</span>
      </header>

      <main>
        <div className="heading">
          <div>
            <div className="eyebrow">{L('eyebrow')}</div>
            <h1>
              Disha <span>Pro Studio</span>
            </h1>
            <p>{L('brandTagline')}</p>
            <div className="brand-capabilities" dir="ltr">Extract · Edit · Convert · Analyze · Create</div>
          </div>
          <div className="signature" dir="ltr">
            {L('signatureBuiltBy')}
            <br />
            <strong>{L('signatureName')}</strong>
          </div>
        </div>

        <div className="workspace">
          <aside>
            <details ref={importPanel} className="panel import-panel" open>
              <summary>{L('chooseFiles')}</summary>
              <div className="section-label">
                <span>01</span> {L('step1')}
              </div>
              <div
                className="drop"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!busyDisabled) load(e.dataTransfer.files);
                }}
              >
                <span className="upload-icon">
                  <Upload size={28} />
                </span>
                <h2>{L('dropTitle')}</h2>
                <p>{L('dropSubtitle')}</p>
                <Button disabled={busyDisabled} onClick={() => picker.current?.click()}>
                  {L('chooseFiles')} <Upload size={16} />
                </Button>
                <input ref={picker} type="file" accept={ACCEPT_ATTRIBUTE} multiple hidden onChange={(e) => load(e.target.files)} />
                <small>{L('dropHint')}</small>
              </div>
              <div className="formats">{L('formatsList')}</div>
              <label className="field">
                {L('encodingLabel')}
                <select disabled={busyDisabled} value={encoding} onChange={(e) => setEncoding(e.target.value)}>
                  <option value="utf-8">{L('encodingUtf8')}</option>
                  <option value="windows-1256">{L('encodingWin1256')}</option>
                  <option value="utf-16le">{L('encodingUtf16')}</option>
                  <option value="iso-8859-6">{L('encodingIso')}</option>
                </select>
              </label>
              <label className="check">
                <input type="checkbox" disabled={busyDisabled} checked={ocr} onChange={(e) => setOcr(e.target.checked)} /> {L('ocrLabel')}
              </label>
              <p className="hint">{L('ocrHint')}</p>
            </details>

            <section className="panel queue">
              <h3>
                <Files size={17} /> {L('queueTitle')} <span>{files.length}</span>
              </h3>
              {files.length ? (
                files.map((f, i) => (
                  <div className="queue-row" key={i}><button
                    onClick={() => {
                      if(text && !window.confirm(L('replaceConfirm')))return;
                      change(f.text);
                      setName(f.name.replace(/\.[^.]+$/, ''));
                    }}
                    className="file-row"
                    disabled={busyDisabled}
                  >
                    <FileText size={18} />
                    <span dir="auto">{f.name}</span>
                    <Check size={14} />
                  </button><button type="button" className="queue-remove" aria-label={L('removeFile')+': '+f.name} onClick={()=>setFiles(old=>old.filter((_,index)=>index!==i))}><X size={16}/></button></div>
                ))
              ) : (
                <p className="hint">{L('queueEmpty')}</p>
              )}
              <p className="hint">{L('queueHint')}</p>
            </section>
          </aside>

          <div className="work-main">
            <section className="panel editor-panel">
              <div className="editor-title">
                <div className="section-label">
                  <span>02</span> {L('step2')}
                </div>
                <div className="editor-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!doc.past.length}
                    onClick={doc.undo}
                  >
                    <Undo2 size={16} /> {L('undo')}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={!doc.future.length} onClick={doc.redo}><Redo2 size={16}/>{L('redo')}</Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!text}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(text);
                        setMessage('copied');
                      } catch {
                        setMessage('copyFailed');
                      }
                    }}
                  >
                    <Copy size={16} /> {L('copy')}
                  </Button>
                </div>
              </div>
              <Textarea
                aria-label={L('step2')}
                dir="auto"
                value={text.slice(editorStart,editorEnd)}
                wrap={text.length>100000?'off':'soft'}
                spellCheck={text.length<=100000}
                onChange={(e) => editVisible(e.target.value)}
                onPaste={(e)=>{const el=e.currentTarget;const pasted=e.clipboardData.getData('text');if(text.length-(el.selectionEnd-el.selectionStart)+pasted.length>LIMITS.chars){e.preventDefault();setMessage('errFileTooLarge');}}}
                onKeyDown={(e)=>{if((e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){if(e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)doc.redo();else doc.undo();}else if(e.key.toLowerCase()==='y'){e.preventDefault();doc.redo();}}}}
                placeholder={L('editorPlaceholder')}
                className="editor"
              />
              {isLarge&&<div className="large-document-hint">
                <p className="hint">{L('largeDocumentMode')}</p>
                <div className="tools"><Button variant="outline" size="sm" disabled={editorStart===0} onClick={()=>setEditorWindow({start:Math.max(0,editorStart-100000),length:100000})}>{L('previousPart')}</Button>
                  <span>{(editorStart+1).toLocaleString(NUM_LOCALE[lang])}–{editorEnd.toLocaleString(NUM_LOCALE[lang])} / {text.length.toLocaleString(NUM_LOCALE[lang])}</span>
                  <Button variant="outline" size="sm" disabled={editorEnd>=text.length} onClick={()=>setEditorWindow({start:editorEnd,length:100000})}>{L('nextPart')}</Button></div>
              </div>}
              <div className="stats">
                <span>
                  <b>{stats.words.toLocaleString(NUM_LOCALE[lang])}</b> {L('statWords')}
                </span>
                <span>
                  <b>{stats.chars.toLocaleString(NUM_LOCALE[lang])}</b> {L('statChars')}
                </span>
                <span>
                  <b>{stats.lines.toLocaleString(NUM_LOCALE[lang])}</b> {L('statLines')}
                </span>
                <span>
                  {L('statReading')} {stats.minutes} {L('statMinutes')}
                </span>
              </div>
            </section>

            <div role="status" aria-live="polite" className={'status ' + (busyDisabled ? 'working' : '')}>
              {busyDisabled ? <span className="spinner" /> : <ShieldCheck size={16} />}
              <span>{messages.length?messages.map((m,i)=><span key={i}>{i>0?' • ':''}{m.count!==undefined?m.count.toLocaleString(NUM_LOCALE[lang])+' ':''}{L(m.code)}{m.detail?' — '+m.detail:''}</span>):L('readyStatus')}</span>
              {cancellable&&<Button variant="outline" size="sm" onClick={cancelTask}>{L('cancel')}</Button>}
            </div>

            <section className="panel toolbox">
              <Tabs defaultValue="clean" dir={dir}>
                <TabsList className="tool-tabs">
                  <TabsTrigger value="clean">
                    <Scissors size={16} /> {L('tabClean')}
                  </TabsTrigger>
                  <TabsTrigger value="search">
                    <Search size={16} /> {L('tabSearch')}
                  </TabsTrigger>
                  <TabsTrigger value="analysis">
                    <Braces size={16} /> {L('tabAnalysis')}
                  </TabsTrigger>
                  <TabsTrigger value="studio"><Sparkles size={16}/>{L('tabStudio')}</TabsTrigger>
                  <TabsTrigger value="secure">
                    <LockKeyhole size={16} /> {L('tabSecure')}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="clean">
                  <h3>{L('cleanTitle')}</h3>
                  <div className="tools">
                    {CLEAN_TOOLS.map(([id, label]) => (
                      <Button
                        variant="outline"
                        key={id}
                        disabled={!text || busyDisabled}
                        onClick={()=>runTransform(id)}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="search">
                  <div className="search-grid">
                    <label>
                      {L('findLabel')}
                      <Input value={find} onChange={(e) => setFind(e.target.value)} dir="auto" />
                    </label>
                    <label>
                      {L('replaceLabel')}
                      <Input value={replacement} onChange={(e) => setReplacement(e.target.value)} dir="auto" />
                    </label>
                    <Button disabled={!find || busyDisabled} onClick={runReplaceAll}>
                      {L('replaceAll')}
                    </Button>
                  </div>
                  <div className="find-options">
                    <label>
                      <input
                        type="checkbox"
                        checked={findOpts.arabic}
                        onChange={(e) => setFindOpts((o) => ({ ...o, arabic: e.target.checked }))}
                      />
                      {L('arabicOption')}
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={findOpts.caseSensitive}
                        onChange={(e) => setFindOpts((o) => ({ ...o, caseSensitive: e.target.checked }))}
                      />
                      {L('caseOption')}
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={findOpts.regex}
                        onChange={(e) => setFindOpts((o) => ({ ...o, regex: e.target.checked }))}
                      />
                      {L('regexOption')}
                    </label>
                  </div>
                  <p className="hint">
                    {matchCount < 0 ? L('invalidSearch') : `${find ? matchCount : 0} ${L('matchesWord')}`}
                  </p>
                  <div className="tools">
                    {EXTRACT_TOOLS.map(([id, label]) => (
                      <Button variant="outline" key={id} disabled={!text || busyDisabled} onClick={()=>runTransform(id)}>
                        {label}
                      </Button>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="analysis">
                  <h3>{L('topWords')}</h3>
                  <div className="word-list">
                    {stats.top.length ? (
                      stats.top.map(([w, n]) => (
                        <span key={w}>
                          {w} <b>{n}</b>
                        </span>
                      ))
                    ) : (
                      <p className="hint">{L('topWordsEmpty')}</p>
                    )}
                  </div>
                  <div className="tools">
                    <Button variant="outline" disabled={!text || busyDisabled} onClick={()=>runTransform('similar')}>
                      {L('similarBtn')}
                    </Button>
                  </div>
                  {similarReport && <pre className="similar-report" dir="auto">{similarReport}</pre>}
                  <label>
                    {L('compareLabel')}
                    <Textarea value={other} onChange={(e)=>{if(e.target.value.length>100000)setMessage('compareLimit');else setOther(e.target.value);}} dir="auto" />
                  </label>
                  <Button
                    variant="outline"
                    disabled={busyDisabled || text.length > 100_000}
                    onClick={runCompare}
                  >
                    {L('compareBtn')}
                  </Button>
                  <div className="diff" dir="auto">
                    {diff.map((d, i) => (
                      <pre key={i} className={d.added ? 'added' : d.removed ? 'removed' : ''}>
                        {d.added ? '+ ' : d.removed ? '\u2212 ' : ''}
                        {d.value}
                      </pre>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="studio"><AiPanel lang={lang} text={text} revision={revision} onApply={(output,at)=>change(output,false,at)} /></TabsContent>
                <TabsContent value="secure">
                  <h3>{L('secureTitle')}</h3>
                  <p className="hint">{L('secureHint')}</p>
                  <Input aria-label={L('secureTitle')} type="file" onChange={(e) => setCryptoFile(e.target.files?.[0] || null)} />
                  <Input
                    aria-label={L('passwordPlaceholder')}
                    type="password"
                    placeholder={L('passwordPlaceholder')}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <div className="tools">
                    <Button disabled={busyDisabled || !cryptoFile || password.length < 10} onClick={() => cryptoAction(true)}>
                      {L('encryptBtn')}
                    </Button>
                    <Button variant="outline" disabled={busyDisabled || !cryptoFile || !password} onClick={() => cryptoAction(false)}>
                      {L('decryptBtn')}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </section>

            <section className="panel session-panel">
              <div>
                <h3>{L('sessionTitle')}</h3>
                <p className="hint">{L('sessionHint')}</p>
              </div>
              <div className="tools">
                <Button variant="outline" disabled={busyDisabled || !text} onClick={saveSession}>
                  {L('saveSession')}
                </Button>
                <Button variant="outline" disabled={busyDisabled} onClick={() => sessionPicker.current?.click()}>
                  {L('restoreSession')}
                </Button>
                <input type="file" accept=".json" ref={sessionPicker} hidden onChange={(e) => restoreSession(e.target.files?.[0])} />
              </div>
            </section>

            <section className="panel export">
              <div>
                <div className="section-label">
                  <span>03</span> {L('step3')}
                </div>
                <p className="hint">{L('exportHint')}</p>
              </div>
              <div className="export-controls">
                <Input aria-label={L('fileNameLabel')} value={name} onChange={(e) => setName(e.target.value)} dir="auto" />
                <select aria-label={L('formatLabel')} value={format} onChange={(e) => setFormat(e.target.value)}>
                  {['txt', 'pdf', 'docx', 'md', 'html', 'json', 'csv'].map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                <Button disabled={!text || busyDisabled} onClick={runExport}>
                  <Download size={17} /> {format === 'pdf' ? L('printPdfBtn') : L('downloadBtn')}
                </Button>
              </div>
            </section>
          </div>
        </div>

        <details className="roadmap">
          <summary>{L('roadmapSummary')}</summary>
          <p>{L('roadmapP1')}</p>
          <p>{L('roadmapP2')}</p>
        </details>
      </main>

      <footer>
        <span dir="ltr">{L('footerRights')}</span>
        <span>{L('footerTagline')}</span>
      </footer>
    </div>
  );
}
