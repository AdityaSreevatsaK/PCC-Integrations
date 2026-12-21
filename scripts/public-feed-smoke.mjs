// One bounded, credential-free validation of private RSS-reader acquisition.
// Only counts, fixed diagnostics and publication/observation timestamps leave memory.
// No full-text retrieval, persistence, external AI, retries or admission.
import assert from 'node:assert/strict';
import {FEEDS,importFeed,fetchFeed,projectPublic,projectPublicReader,readerHeadlineLink} from '../src/public-intelligence/public-feeds.ts';
const sources=['un-geneva','arxiv-ai','ht-india','ht-world','ht-technology'];
const firstParty=(s,url)=>{
 if(s.startsWith('ht-'))return readerHeadlineLink(s,url)?.url===url;
 if(s==='arxiv-ai')return /^https:\/\/arxiv\.org\/abs\/\d{4}\.\d{4,5}$/.test(url);
 return /^https:\/\/www\.ungeneva\.org\/en\/news-media\/press-release\/\d{4}\/\d{2}\/[a-z0-9-]{1,180}$/.test(url);
};
const makePolicy=(s,n)=>({source:s,revision:1,validUntil:new Date(n+3600000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false});
// New source and projection cases only. Controlled RSS, real parser and URL.
const testNow=Date.now(),iso=new Date(testNow).toISOString(),batches=[],policies=[];
for(const [s,section,category,number] of [['ht-india','india-news','national','111'],['ht-world','world-news','international','222'],['ht-technology','technology','technology','333']]){
 const p=makePolicy(s,testNow),url='https://www.hindustantimes.com/'+section+'/synthetic-'+number+'-101797829934'+number+'.html';
 assert.equal(readerHeadlineLink(s,url+'?utm_source=rss')?.url,url);
 for(const bad of [url+'?redirect=bad',url+'#x',url.replace('www.hindustantimes.com','www.hindustantimes.com.invalid'),url+'?utm_source=rss&utm_source=dup'])assert.equal(readerHeadlineLink(s,bad),null);
 const item=(i)=>'<item><title>Synthetic '+section+' '+i+'</title><link>'+url.replace('.html',i+'.html')+'?utm_source=rss</link><pubDate>'+new Date(testNow).toUTCString()+'</pubDate></item>';
 const xml='<rss version="2.0"><channel>'+item(1)+item(2)+'</channel></rss>';
 const batch=importFeed(s,xml,p,iso,iso,u=>firstParty(s,u));
 assert.ok(batch);assert.equal(batch.items.length,2);assert.ok(batch.items.every(x=>x.category===category&&x.publisher==='Hindustan Times'&&x.kind==='publisher_headline'&&!x.url.includes('?')));
 batches.push(batch);policies.push(p);
}
assert.equal(projectPublic(batches,policies,iso).items.length,3);
assert.equal(projectPublicReader(batches,policies,iso).items.length,6);
console.log('PCC_EXPANDED_PARSER_CONTROLLED_OK');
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
