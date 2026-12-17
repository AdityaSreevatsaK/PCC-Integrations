// Proposed read-only, opt-in CI smoke; review exact script and endpoints before running in CI.
// No credentials, private inputs, feed content output, persistence, retry, or admission.
import {FEEDS,MAX_FEED_BYTES} from '../src/public-intelligence/public-feeds.ts';
import {setTimeout as delay} from 'node:timers/promises';
const results=[];
for(const [source,definition] of Object.entries(FEEDS)){
 if(source==='arxiv-se')await delay(3000);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 let response,reader,bytes=0;
 try{
  response=await fetch(definition.url,{method:'GET',redirect:'error',credentials:'omit',cache:'no-store',headers:{Accept:'application/atom+xml, application/rss+xml, application/xml, text/xml'},signal:controller.signal});
  const mime=response.headers.get('content-type')??'';
  const typeOK=/^\s*(?:application\/(?:atom\+xml|rss\+xml|xml)|text\/xml)(?:\s*;|\s*$)/i.test(mime);
  if(!response.ok||response.redirected||response.url!==definition.url||!typeOK||!response.body){results.push({source,status:response.status,outcome:'unexpected_response'});continue;}
  const declared=response.headers.get('content-length');if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_FEED_BYTES)){results.push({source,status:response.status,outcome:'declared_size_exceeds_cap'});continue;}
  reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let head='';
  for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.length;if(bytes>MAX_FEED_BYTES){controller.abort();throw new Error('BYTE_CAP');}const text=decoder.decode(part.value,{stream:true});if(head.length<4096)head=(head+text).slice(0,4096);}
  const end=decoder.decode();if(head.length<4096)head=(head+end).slice(0,4096);
  // Envelope check only, not parsing, first-party rights clearance, or accepted content.
  const envelope=definition.format==='atom'?/<feed(?:\s|>)/.test(head):/<rss(?:\s|>)/.test(head);
  results.push({source,status:response.status,decodedBytes:bytes,outcome:envelope?'bounded_xml_envelope':'unexpected_xml_envelope'});
 }catch(e){const code=e?.cause?.code;const outcome=e?.message==='BYTE_CAP'?'decoded_size_exceeds_cap':controller.signal.aborted?'deadline_or_abort':code==='ENOTFOUND'||code==='EAI_AGAIN'?'dns_failure':'transport_or_decode_failure';results.push({source,outcome,decodedBytes:Math.min(bytes,MAX_FEED_BYTES)});}
 finally{clearTimeout(timer);if(reader){await reader.cancel().catch(()=>{});reader.releaseLock();}else if(response?.body){await response.body.cancel().catch(()=>{});}}
}
console.log(JSON.stringify({maxDecodedBytesPerSource:MAX_FEED_BYTES,requestCount:results.length,results,scope:'connectivity and XML envelope only; no content admitted'},null,2));
if(results.some(x=>x.outcome!=='bounded_xml_envelope'))process.exitCode=1;
