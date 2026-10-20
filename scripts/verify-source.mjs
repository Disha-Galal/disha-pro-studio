import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const manifest=JSON.parse(readFileSync(path.join(root,'SOURCE_MANIFEST_SHA256.json'),'utf8'));
const errors=[];
for(const [file,expected] of Object.entries(manifest.files)){
  try{const actual=createHash('sha256').update(readFileSync(path.join(root,file))).digest('hex');if(actual!==expected)errors.push(file);}catch{errors.push(file);}
}
if(errors.length){console.error('Source integrity failed:',errors);process.exit(1);}
console.log(`PASS: ${Object.keys(manifest.files).length} source files match the candidate manifest.`);
