// Resolve the observed official same-origin UN redirect without following an
// arbitrary Location or printing any article content; one exact extra GET only.
import {importFeed} from '../src/public-intelligence/public-feeds.ts';
const url='https://www.ungeneva.org/news-media/press-releases-list/rss.xml';
const init={method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',headers:{Accept:'application/rss+xml, application/xml, text/xml'}};
const out=[];
try{
 const first=await fetch(url,{...init,signal:AbortSignal.timeout(5000)});
 const loc=first.headers.get('location'),target=loc?new URL(loc,url):null;
 const safe=target&&target.origin==='https://www.ungeneva.org'&&!target.username&&!target.password&&!target.search&&!target.hash&&/^\/(?:en\/)?news-media\/press-releases-list\/rss\.xml$/.test(target.pathname)&&target.href!==url;
 out.push({stage:'redirect',status:first.status,target:safe?target.href:null});
 await first.body?.cancel();
 if(first.status===301&&safe){
  const observedAt=new Date().toISOString(),r=await fetch(target.href,{...init,signal:AbortSignal.timeout(8000)});
  const mime=r.headers.get('content-type')?.split(';')[0]??null;
  let bytes=0,raw='',accepted=null,diag=[];
  if(r.status===200&&r.url===target.href&&r.body&&['application/rss+xml','application/xml','text/xml'].includes(mime)){
   const rd=r.body.getReader(),dec=new TextDecoder('utf-8',{fatal:true});try{for(;;){const v=await rd.read();if(v.done)break;bytes+=v.value.length;if(bytes>131072)throw Error('cap');raw+=dec.decode(v.value,{stream:true});}raw+=dec.decode();}finally{await rd.cancel().catch(()=>{});rd.releaseLock();}
   const p={source:'un-geneva',revision:1,validUntil:new Date(Date.parse(observedAt)+3600000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false};
   accepted=importFeed('un-geneva',raw,p,observedAt,new Date().toISOString(),u=>/^https:\/\/www\.ungeneva\.org\/en\/news-media\/press-release\/\d{4}\/\d{2}\/[a-z0-9-]{1,180}$/.test(u),e=>diag.push(e));
  }else await r.body?.cancel();
  out.push({stage:'fixed-target',status:r.status,mime,bytes,count:accepted?.items.length??0,latestDate:accepted?.items[0]?.date??null,observedAt:accepted?.observedAt??null,diagnostics:diag});
 }
}catch{out.push({stage:'transport',outcome:'unavailable'});}
console.log('PCC_UN_FIXED_TARGET '+JSON.stringify(out));
if(!out.some(x=>x.stage==='fixed-target'&&x.count>0))process.exitCode=1;
