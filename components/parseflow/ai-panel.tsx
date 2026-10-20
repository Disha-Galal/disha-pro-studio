'use client';
import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
import {GOALS,type Goal,type LocalResult} from '@/lib/ai/local';
import {runJob} from '@/lib/workers/client';
import {save} from '@/lib/download';
import {t,type Lang} from '@/lib/i18n';
export function AiPanel({lang,text,revision,onApply}:{lang:Lang;text:string;revision:number;onApply:(text:string,revision:number)=>boolean}){
  const L=(key:string)=>t(lang,key);
  const [mode,setMode]=useState<'summary'|'prompt'>('summary');
  const [goal,setGoal]=useState<Goal>('analyze');
  const [hint,setHint]=useState('');
  const [result,setResult]=useState<{value:LocalResult;revision:number}|null>(null);
  const [part,setPart]=useState(0);
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  async function generate(){
    active.current?.abort();const controller=new AbortController();active.current=controller;setBusy(true);setStatus('');
    try{const value=await runJob('ai',{text,mode,goal,hint,lang},{signal:controller.signal,revision});setResult({value,revision});setPart(0);}
    catch(e){setStatus(e instanceof Error&&e.name==='AbortError'?'cancelled':e instanceof Error&&e.name==='UserError'?e.message:'analysisFailed');}
    finally{if(active.current===controller){active.current=null;setBusy(false);}}
  }
  const output=result?.value.parts[part]||'';
  return <div className="studio-panel">
    <h3>{L('studioTitle')}</h3><p className="hint">{L('studioHint')}</p>
    <div className="studio-controls">
      <label>{L('studioMode')}<select value={mode} onChange={e=>setMode(e.target.value as 'summary'|'prompt')}><option value="summary">{L('localSummary')}</option><option value="prompt">{L('promptBuilder')}</option></select></label>
      {mode==='prompt'&&<label>{L('promptGoal')}<select value={goal} onChange={e=>setGoal(e.target.value as Goal)}>{GOALS.map(g=><option key={g} value={g}>{L('goal_'+g)}</option>)}</select></label>}
    </div>
    {mode==='prompt'&&<label>{L('customHint')}<Textarea value={hint} maxLength={2000} onChange={e=>setHint(e.target.value)} dir="auto" /></label>}
    <div className="tools"><Button disabled={!text.trim()||busy} onClick={generate}>{L('generatePreview')}</Button>{busy&&<Button variant="outline" onClick={()=>active.current?.abort()}>{L('cancel')}</Button>}</div>
    <p role="status" aria-live="polite" className="hint">{busy?L('studioWorking'):status?L(status):''}</p>
    {result&&<div className="studio-result">
      <p className="studio-metadata">{L(result.value.kind==='summary'?'extractiveLabel':'promptLabel')} · {L('localSource')}<br/>{L('coverage')}: {result.value.coverage.includedChars.toLocaleString(lang)} / {result.value.coverage.totalChars.toLocaleString(lang)} · {L('noClip')}</p>
      {result.revision!==revision&&<p className="hint stale">{L('staleResult')}</p>}
      {result.value.parts.length>1&&<label>{L('promptPart')}<select value={part} onChange={e=>setPart(Number(e.target.value))}>{result.value.parts.map((_,i)=><option key={i} value={i}>{i+1} / {result.value.parts.length}</option>)}</select><p className="hint">{L('partsHint')}</p></label>}
      <Textarea readOnly aria-label={L('previewLabel')} value={output} dir="auto" className="studio-preview" />
      {result.value.keywords.length>0&&<p className="hint">{L('keywordsLabel')}: {result.value.keywords.join(' · ')}</p>}
      {result.value.sourceSpans.length>0&&<details><summary>{L('sourceSpans')}</summary>{result.value.sourceSpans.map(s=><blockquote key={s.start} dir="auto"><small>{s.start}–{s.end}</small><p>{s.text}</p></blockquote>)}</details>}
      <div className="tools">
        <Button variant="outline" onClick={async()=>{try{await navigator.clipboard.writeText(output);setStatus('copied');}catch{setStatus('copyFailed');}}}>{L('copy')}</Button>
        <Button variant="outline" onClick={()=>save(new Blob([result.value.text],{type:'text/plain;charset=utf-8'}),'disha-studio-'+result.value.kind+'.txt')}>{L('downloadAll')}</Button>
        <Button disabled={result.revision!==revision||result.value.text.length>2000000} onClick={()=>{if(onApply(result.value.text,result.revision))setStatus('modifiedMsg');}}>{L('applyToEditor')}</Button>
      </div>
    </div>}
  </div>;
}
