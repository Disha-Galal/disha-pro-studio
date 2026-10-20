import EngineWorker from './engine.worker?worker';
import type { Inputs, Outputs, Request, Response } from './protocol';
import { UserError } from '../errors';
let nextJob=0;
/** One owned worker per job: termination interrupts even pathological synchronous parsers/regex. */
export function runJob<K extends keyof Inputs>(kind:K,input:Inputs[K],options:{signal?:AbortSignal;revision?:number;timeout?:number}={}):Promise<Outputs[K]> {
  return new Promise((resolve,reject)=>{
    if(options.signal?.aborted){reject(new DOMException('Aborted','AbortError'));return;}
    if(typeof Worker==='undefined'){reject(new UserError('workerUnavailable'));return;}
    let worker:Worker;
    try{worker=new EngineWorker();}catch{reject(new UserError('workerUnavailable'));return;}
    const jobId=++nextJob,revision=options.revision??0;
    const cleanup=()=>{clearTimeout(timer);options.signal?.removeEventListener('abort',abort);worker.terminate();};
    const abort=()=>{cleanup();reject(new DOMException('Aborted','AbortError'));};
    const timer=setTimeout(()=>{cleanup();reject(new UserError('taskTimeout'));},options.timeout??(kind==='parse'||kind==='docx'?30000:5000));
    options.signal?.addEventListener('abort',abort,{once:true});
    worker.onerror=()=>{cleanup();reject(new UserError('processingFailed'));};
    worker.onmessage=({data}:MessageEvent<Response>)=>{if(data.jobId!==jobId||data.revision!==revision)return;cleanup();if(data.type==='error')reject(new UserError(data.code));else resolve(data.result as Outputs[K]);};
    const request={jobId,revision,kind,input} as Request<K>;
    try{worker.postMessage(request,kind==='parse'?[(input as Inputs['parse']).data]:[]);}catch{cleanup();reject(new UserError('processingFailed'));}
  });
}
