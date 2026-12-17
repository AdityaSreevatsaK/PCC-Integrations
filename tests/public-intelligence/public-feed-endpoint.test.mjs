import {test} from 'node:test';import assert from 'node:assert/strict';
import {FEEDS,fetchFeed} from '../../src/public-intelligence/public-feeds.ts';
test('PIB uses exact advertised HTTPS press-release endpoint, no redirect fallback',async()=>{
 const endpoint='https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1';assert.equal(FEEDS.pib.url,endpoint);
 const now='2026-12-17T01:00:00.000Z',p={source:'pib',revision:1,validUntil:'2026-12-18T00:00:00.000Z',display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false};let calls=0;
 const fetcher=async(url,init)=>{calls++;assert.equal(url,endpoint);assert.equal(init.redirect,'error');assert.equal(init.credentials,'omit');const r=new Response('<rss version="2.0"><channel><item><title>Controlled test title</title><link>https://www.pib.gov.in/PressReleasePage.aspx?PRID=12345</link><pubDate>Wed, 16 Dec 2026 01:00:00 GMT</pubDate></item></channel></rss>',{headers:{'Content-Type':'application/rss+xml'}});Object.defineProperty(r,'url',{value:endpoint});return r;};
 const result=await fetchFeed('pib',p,now,new AbortController().signal,fetcher,()=>true);assert.equal(calls,1);assert.equal(result.items[0].id,'pib:12345');
});
