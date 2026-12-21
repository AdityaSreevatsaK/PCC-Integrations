// One bounded, credential-free validation of private RSS-reader acquisition.
// Only counts, fixed diagnostics and publication/observation timestamps leave memory.
// No full-text retrieval, persistence, external AI, retries or admission.
import assert from 'node:assert/strict';
import {FEEDS,importFeed,fetchFeed,projectPublic,projectPublicReader,readerHeadlineLink} from '../src/public-intelligence/public-feeds.ts';
const sources=['ht-india','ht-world'];
const firstParty=(s,url)=>{
 if(s.startsWith('ht-'))return readerHeadlineLink(s,url)?.url===url;
 if(s==='arxiv-ai')return /^https:\/\/arxiv\.org\/abs\/\d{4}\.\d{4,5}$/.test(url);
 return /^https:\/\/www\.ungeneva\.org\/en\/news-media\/press-release\/\d{4}\/\d{2}\/[a-z0-9-]{1,180}$/.test(url);
};
const makePolicy=(s,n)=>({source:s,revision:1,validUntil:new Date(n+3600000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false});
// Measured entry count boundary only, existing successful sources not retested.
const n=Date.now(),iso=new Date(n).toISOString();
for(const [s,section,cap] of [['ht-india','india-news',100],['ht-world','world-news',100],['ht-technology','technology',32]]){
 const policy=makePolicy(s,n);
 const xml=(count)=>'<rss version="2.0"><channel>'+Array.from({length:count},(_,i)=>'<item><title>Synthetic headline '+i+'</title><link>https://www.hindustantimes.com/'+section+'/synthetic-headline-'+(101797829934000+i)+'.html</link><pubDate>'+new Date(n).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>';
 if(s!=='ht-technology'){const b=importFeed(s,xml(cap),policy,iso,iso,u=>firstParty(s,u));assert.ok(b);assert.equal(b.items.length,4);}
 const diagnostics=[];assert.equal(importFeed(s,xml(cap+1),policy,iso,iso,u=>firstParty(s,u),e=>diagnostics.push(e)),null);
}
console.log('PCC_MEASURED_ENTRY_CAP_OK');
// Exactly one actual GET per source, sequentially. No repeated arXiv request.
const results=[];
for(const source of sources){
 const start=Date.now(),policy=makePolicy(source,start),observedAt=new Date(start).toISOString();
 const diagnostics=[];let httpStatus=null;
 const batch=await fetchFeed(source,policy,observedAt,AbortSignal.timeout(8000),async(input,init)=>{
  assert.equal(input,FEEDS[source].url);assert.equal(init.method,'GET');assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');assert.equal(new Headers(init.headers).has('Authorization'),false);assert.equal(new Headers(init.headers).has('Cookie'),false);
  const r=await fetch(input,init);httpStatus=r.status;return r;
 },url=>firstParty(source,url),event=>diagnostics.push(event));
 const projected=batch?projectPublic([batch],[policy],new Date().toISOString()):null;
 results.push({source,httpStatus,status:projected?.freshness??'unavailable',count:batch?.items.length??0,latestDate:batch?.items[0]?.date??null,observedAt:batch?.observedAt??null,diagnostics});
}
console.log('PCC_LIVE_READER_RESULTS '+JSON.stringify({requestCount:results.length,results}));
if(results.some(r=>r.status==='unavailable'))process.exitCode=1;
