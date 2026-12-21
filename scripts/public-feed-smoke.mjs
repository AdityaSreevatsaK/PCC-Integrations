// New source validation only; no credentials, article text or private data logged.
import assert from 'node:assert/strict';
import {FEEDS,fetchFeed,importFeed,readerHeadlineLink,readerRank,readerCategory,projectPublicReader,importFestivalCalendar} from '../src/public-intelligence/public-feeds.ts';
const n=Date.now(),iso=new Date(n).toISOString(),d=iso.slice(0,10);
const policy=(s)=>({source:s,revision:1,validUntil:new Date(n+3600000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false});
const h=(source,title,category='technology')=>({source,title,category,date:d,observedAt:iso,id:'x'});
assert.equal(readerRank(h('ht-technology','Best phones under ₹20000')),-4);
assert.equal(readerRank(h('ht-world','Diplomatic treaty talks')),2);
assert.equal(readerCategory(h('ht-business','OpenAI launches agent','economy')),'ai_ml');
assert.equal(readerCategory(h('ht-technology','Best phones with AI assistants')),'technology');
const xml=(section,titles)=>'<rss version="2.0"><channel>'+titles.map((title,i)=>'<item><title>'+title+'</title><link>https://www.hindustantimes.com/'+section+'/synthetic-headline-'+(101797829934000+100*['technology','politics','business','india-news'].indexOf(section)+i)+'.html</link><pubDate>'+new Date(n).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>';
const entries=[];
for(const [s,section,titles] of [['ht-technology','technology',['Best phones under Rs 20000','Celebrity viral video','Cybersecurity software patch','OpenAI launches new AI models','Cloud computing infrastructure']],['ht-politics','politics',['Parliament passes bill','Election timetable']],['ht-business','business',['Central bank revises rates','OpenAI announces AI agents']]]){
 const b=importFeed(s,xml(section,titles),policy(s),iso,iso,u=>readerHeadlineLink(s,u)?.url===u);assert.ok(b);entries.push(b);
 if(s==='ht-technology')assert.notEqual(b.items[0].title,'Best phones under Rs 20000');
}
const v=projectPublicReader(entries,entries.map(b=>b.policy),iso);
for(const c of ['technology','ai_ml','politics','economy'])assert.equal(v.categories[c],'partial');
assert.ok(v.items.some(x=>x.source==='ht-business'&&x.category==='ai_ml'));
const url='https://www.drikpanchang.com/kannada/calendar/kannada-calendar.html?geoname-id=1277333&year=2027',row={id:'rama-navami',title:'Shri Rama Navami',date:'2027-04-15',kind:'observance',sources:[url]};
assert.ok(importFestivalCalendar([row]));assert.equal(importFestivalCalendar([{...row,date:'2027-04-16'}]),null);
const shared=xml('india-news',['Parliament passes bill']);
const samePolitics=importFeed('ht-politics',shared,policy('ht-politics'),iso,iso,u=>readerHeadlineLink('ht-politics',u)?.url===u);
const sameIndia=importFeed('ht-india',shared,policy('ht-india'),iso,iso,u=>readerHeadlineLink('ht-india',u)?.url===u);
assert.ok(samePolitics&&sameIndia);
const dedup=projectPublicReader([sameIndia,samePolitics],[sameIndia.policy,samePolitics.policy],iso);
assert.equal(dedup.items.length,1);assert.equal(dedup.items[0].category,'politics');
console.log('PCC_QUALITY_CONTROLLED_OK');
const results=[];
for(const s of ['ht-politics','ht-business']){
 let status=null;const diagnostics=[];
 const b=await fetchFeed(s,policy(s),new Date().toISOString(),AbortSignal.timeout(8000),async(url,init)=>{assert.equal(url,FEEDS[s].url);assert.equal(init.credentials,'omit');const r=await fetch(url,init);status=r.status;return r;},u=>readerHeadlineLink(s,u)?.url===u,e=>diagnostics.push(e));
 results.push({source:s,httpStatus:status,count:b?.items.length??0,latestDate:b?.items[0]?.date??null,observedAt:b?.observedAt??null,diagnostics});
}
// Direct official UN probes only, never follow redirects or admit content.
for(const [name,url] of [['un-geneva','https://www.ungeneva.org/news-media/press-releases-list/rss.xml'],['un-hq','https://news.un.org/feed/subscribe/en/news/all/rss.xml']]){
 try{const r=await fetch(url,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000),headers:{Accept:'application/rss+xml, application/xml, text/xml'}});const loc=r.headers.get('location');let redirectHost=null;if(loc){try{redirectHost=new URL(loc,url).hostname}catch{}}results.push({source:name,httpStatus:r.status,mime:r.headers.get('content-type')?.split(';')[0]??null,redirectHost});await r.body?.cancel();}catch{results.push({source:name,outcome:'transport_failure'});}
}
console.log('PCC_QUALITY_LIVE_RESULTS '+JSON.stringify(results));
if(results.slice(0,2).some(r=>!r.count))process.exitCode=1;
