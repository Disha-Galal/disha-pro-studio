export type ProgressFn=(message:string)=>void;
type OcrWorker=import('tesseract.js').Worker;
let ocrWorker:OcrWorker|null=null;
let generation=0;
export async function releaseOcr():Promise<void>{
  generation++;
  const worker=ocrWorker;ocrWorker=null;
  if(worker)await worker.terminate();
}
export async function recognizeText(source:import('tesseract.js').ImageLike,update:ProgressFn,signal?:AbortSignal):Promise<string>{
  signal?.throwIfAborted();
  const ownGeneration=generation;
  let last=-5,lastTime=0;
  const abort=()=>{if(ownGeneration===generation)void releaseOcr();};
  signal?.addEventListener('abort',abort,{once:true});
  try{
    if(!ocrWorker){
      update('ocrLoading');
      const {createWorker}=await import('tesseract.js');
      const worker=await createWorker('ara+eng',1,{
        workerPath:'/ocr/worker.min.js',corePath:'/ocr/core',
        langPath:'/ocr/lang',
        logger:(m:{status:string;progress:number})=>{
          if(ownGeneration!==generation||signal?.aborted)return;
          const n=Math.round(m.progress*100),now=Date.now();
          if(m.status==='recognizing text'&&(n===100||n-last>=5||now-lastTime>250)){last=n;lastTime=now;update('ocrReading');}
        },
      });
      if(signal?.aborted||ownGeneration!==generation){await worker.terminate();throw new DOMException('Aborted','AbortError');}
      ocrWorker=worker;
    }
    const worker=ocrWorker;
    const result=await worker.recognize(source);
    signal?.throwIfAborted();update('ocrComplete');return result.data.text;
  }finally{signal?.removeEventListener('abort',abort);}
}
