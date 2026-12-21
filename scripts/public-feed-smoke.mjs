import {createHash} from 'node:crypto';
import {FEEDS,fetchFeed} from '../src/public-intelligence/public-feeds.ts';
const s='nist-it',now=new Date().toISOString(),policy={source:s,revision:1,validUntil:new Date(Date.parse(now)+3600000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false};let httpStatus=null,diagnostics=[];
const batch=await fetchFeed(s,policy,now,AbortSignal.timeout(8000),async(url,init)=>{if(url!==FEEDS[s].url||init.credentials!=='omit'||init.redirect!=='error')throw Error('contract');const r=await fetch(url,init);httpStatus=r.status;return r;},u=>/^https:\/\/www\.nist\.gov\/news-events\/news\/\d{4}\/(?:0[1-9]|1[0-2])\/[a-z0-9][a-z0-9-]{0,179}$/.test(u),e=>diagnostics.push(e));
console.log('PCC_NIST_EDITORIAL '+JSON.stringify({httpStatus,accepted:batch?.items.length??0,latest:batch?.items[0]?.date??null,diagnostics}));
const image='https://www.nist.gov/sites/default/files/styles/480_x_480_limit/public/images/2026/11/02/RMF-redesign-rounded-other_graphics_SI.png.webp?itok=twzIoZf9';
try{
 const r=await fetch(image,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'image/webp'},signal:AbortSignal.timeout(8000)});
 if(r.status!==200||r.url!==image||r.headers.get('content-type')?.split(';')[0]!=='image/webp'||!r.body)throw Error('response');
 let size=0;const chunks=[],reader=r.body.getReader();try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.length;if(size>65536)throw Error('size');chunks.push(Buffer.from(x.value));}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const bytes=Buffer.concat(chunks);if(bytes.length<30||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)throw Error('format');
 let p=12,w=0,h=0;while(p+8<=bytes.length){const k=bytes.toString('ascii',p,p+4),n=bytes.readUInt32LE(p+4),o=p+8;if(o+n>bytes.length)throw Error('chunk');if(k==='ANIM'||k==='ANMF')throw Error('animation');if(k==='VP8X'&&n===10){if(bytes[o]&2)throw Error('animation');w=1+bytes.readUIntLE(o+4,3);h=1+bytes.readUIntLE(o+7,3);}if(k==='VP8 '&&n>=10&&bytes[o+3]===157&&bytes[o+4]===1&&bytes[o+5]===42){w=bytes.readUInt16LE(o+6)&16383;h=bytes.readUInt16LE(o+8)&16383;}if(k==='VP8L'&&n>=5&&bytes[o]===47){let b=bytes.readUInt32LE(o+1);w=1+(b&16383);h=1+((b>>>14)&16383);}p=o+n+(n%2);}
 if(p!==bytes.length||w<32||h<32||w>480||h>480)throw Error('dimensions');
 console.log('PCC_REVIEWED_IMAGE '+JSON.stringify({size,w,h,sha256:createHash('sha256').update(bytes).digest('hex'),credit:'Natasha Hanacek/NIST'}));
 const base64=bytes.toString('base64');for(let i=0;i<base64.length;i+=3000)console.log('PCC_PUBLIC_IMAGE_BYTES '+(i/3000)+' '+base64.slice(i,i+3000));
}catch(e){console.log('PCC_REVIEWED_IMAGE_UNAVAILABLE '+String(e.message).slice(0,80));process.exitCode=1;}
