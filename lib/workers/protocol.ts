import type { Change } from 'diff';
import type { FindOpts, statistics } from '../text-tools';
import type { Goal, LocalResult } from '../ai/local';
export type Inputs = {
  pdfLayout:{items:unknown[];viewport:number[]}; docx: {text:string}; stats: {text:string}; count: {text:string;query:string;options:FindOpts};
  replace: {text:string;query:string;replacement:string;options:FindOpts};
  transform: {text:string;tool:string}; diff: {text:string;other:string};
  parse: {data:ArrayBuffer;extension:string;encoding:string};
  ai: {text:string;mode:'summary'|'prompt';goal:Goal;hint:string;lang:'ar'|'en'};
};
export type Outputs = { pdfLayout:string; docx:Blob; stats:ReturnType<typeof statistics>; count:number; replace:{text:string;count:number}; transform:string;diff:Change[];parse:string;ai:LocalResult };
export type Request<K extends keyof Inputs = keyof Inputs> = {jobId:number;revision:number;kind:K;input:Inputs[K]};
export type Response = {jobId:number;revision:number} & ({type:'result';result:unknown}|{type:'error';code:string});
