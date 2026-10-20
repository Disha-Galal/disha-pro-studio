'use client';
import {useSyncExternalStore} from 'react';
import {LANG_STORAGE_KEY,type Lang} from '@/lib/i18n';
let memory:Lang='ar';
const listeners=new Set<()=>void>();
const subscribe=(callback:()=>void)=>{listeners.add(callback);window.addEventListener('storage',callback);return ()=>{listeners.delete(callback);window.removeEventListener('storage',callback);};};
const snapshot=():Lang=>{try{const saved=localStorage.getItem(LANG_STORAGE_KEY);if(saved==='en'||saved==='ar')return saved;}catch{}return memory;};
export function useLanguage(){
  const lang=useSyncExternalStore(subscribe,snapshot,():Lang=>'ar');
  return [lang,(next:Lang)=>{memory=next;try{localStorage.setItem(LANG_STORAGE_KEY,next);}catch{}listeners.forEach(f=>f());}] as const;
}
