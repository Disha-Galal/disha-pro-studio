import { UserError } from './errors';
export function imageDimensions(b:Uint8Array,ext:string):{width:number;height:number}{
  const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
  try{
    if(ext==='png')return {width:v.getUint32(16),height:v.getUint32(20)};
    if(ext==='webp'){
      const type=new TextDecoder().decode(b.subarray(12,16));
      const u24=(i:number)=>b[i]+(b[i+1]<<8)+(b[i+2]<<16);
      if(type==='VP8X')return {width:u24(24)+1,height:u24(27)+1};
      if(type==='VP8L'&&b[20]===0x2f)return {width:1+((b[22]&63)<<8|b[21]),height:1+((b[24]&15)<<10|b[23]<<2|b[22]>>6)};
      if(type==='VP8 '&&b[23]===0x9d&&b[24]===1&&b[25]===0x2a)return {width:v.getUint16(26,true)&16383,height:v.getUint16(28,true)&16383};
    }
    if(ext==='jpg'||ext==='jpeg'){
      let pos=2;
      while(pos+4<b.length){
        if(b[pos++]!==255)break;while(b[pos]===255)pos++;
        const marker=b[pos++];if(marker===0xda||marker===0xd9)break;
        if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
        const length=v.getUint16(pos);if(length<2)break;
        if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return {height:v.getUint16(pos+3),width:v.getUint16(pos+5)};
        pos+=length;
      }
    }
  }catch{throw new UserError('fileMismatch');}
  throw new UserError('fileMismatch');
}
