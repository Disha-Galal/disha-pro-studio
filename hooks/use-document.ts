'use client';
import {useCallback,useReducer,useRef} from 'react';
import {LIMITS} from '@/lib/limits';
export type DocumentState={text:string;revision:number;past:string[];future:string[];lastTyping:number};
export const initialDocument:DocumentState={text:'',revision:0,past:[],future:[],lastTyping:0};
type Action={type:'edit';text:string;typing?:boolean;time:number}|{type:'undo'|'redo'};
function bounded(items:string[],currentChars:number):string[]{
  const out=items.slice(-30);let chars=currentChars;for(let i=out.length-1;i>=0;i--){chars+=out[i].length;if(chars>8_000_000)return out.slice(i+1);}return out;
}
export function documentReducer(s:DocumentState,a:Action):DocumentState{
  if(a.type==='edit'){
    if(a.text===s.text||a.text.length>LIMITS.chars)return s;
    const coalesce=!!a.typing&&s.lastTyping>0&&a.time-s.lastTyping<750;
    return {text:a.text,revision:s.revision+1,past:bounded(coalesce?s.past:[...s.past,s.text],a.text.length),future:[],lastTyping:a.typing?a.time:0};
  }
  if(a.type==='undo'&&s.past.length)return {text:s.past.at(-1)!,past:s.past.slice(0,-1),future:bounded([...s.future,s.text],0),revision:s.revision+1,lastTyping:0};
  if(a.type==='redo'&&s.future.length)return {text:s.future.at(-1)!,past:bounded([...s.past,s.text],0),future:s.future.slice(0,-1),revision:s.revision+1,lastTyping:0};
  return s;
}
export function useDocument(){
  const [state,dispatch]=useReducer(documentReducer,initialDocument);
  const current=useRef(state);
  const apply=useCallback((action:Action)=>{current.current=documentReducer(current.current,action);dispatch(action);},[]);
  const commit=useCallback((text:string,typing=false,expectedRevision?:number)=>{
    if(text.length>LIMITS.chars||expectedRevision!==undefined&&current.current.revision!==expectedRevision)return false;
    apply({type:'edit',text,typing,time:Date.now()});return true;
  },[apply]);
  return {...state,current,commit,undo:()=>apply({type:'undo'}),redo:()=>apply({type:'redo'})};
}
