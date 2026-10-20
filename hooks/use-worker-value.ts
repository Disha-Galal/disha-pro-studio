'use client';
import {useEffect,useState} from 'react';
import {runJob} from '@/lib/workers/client';
import type {Inputs,Outputs} from '@/lib/workers/protocol';
/** Retain the last good derived value while a debounced, abortable computation runs. */
export function useWorkerValue<K extends 'stats'|'count'>(kind:K,input:Inputs[K],revision:number,initial:Outputs[K]){
  const [value,setValue]=useState(initial);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{void runJob(kind,input,{signal:controller.signal,revision}).then(setValue).catch(e=>{if(e.name!=='AbortError'&&kind==='count')setValue(-1 as Outputs[K]);});},250);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[kind,input,revision]);
  return value;
}
