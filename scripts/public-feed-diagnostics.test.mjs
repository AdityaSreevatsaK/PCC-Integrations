import test from 'node:test';
import assert from 'node:assert/strict';
import {probeAlternative} from './public-feed-diagnostics.mjs';
const endpoint='https://www.bls.gov/feed/cpi.rss';
const previous='https://www.nist.gov/news-events/information%20technology/rss.xml';
async function run(body,{status=200,url=endpoint,headers={'content-type':'application/rss+xml'}}={}){
 const response=new Response(body,{status,headers});Object.defineProperty(response,'url',{value:url});
 let calls=0;const result=await probeAlternative(async(u,init)=>{calls++;assert.equal(u,endpoint);assert.equal(init.method,'GET');assert.equal(init.redirect,'manual');assert.equal(init.credentials,'omit');assert.equal(init.cache,'no-store');assert.ok(init.signal instanceof AbortSignal);return response;});
 assert.equal(calls,1);assert.equal(result.source,'bls-cpi-diagnostic');return result;
}
test('fixed BLS CPI endpoint, diagnostic label and no content',async()=>{
 const result=await run('<?xml version="1.0"?><rss version="2.0"><channel>PRIVATE_FIXTURE</channel></rss>');
 assert.equal(result.outcome,'bounded_rss_envelope');assert.equal(result.status,200);assert.ok(result.decodedBytes>0);assert.ok(!JSON.stringify(result).includes('PRIVATE_FIXTURE'));
});
test('previous NIST endpoint and BLS alternate feed cannot satisfy exact CPI endpoint',async()=>{
 for(const url of [previous,'https://www.bls.gov/feed/cpi_latest.rss'])assert.equal((await run('<rss version="2.0"></rss>',{url})).outcome,'unexpected_endpoint');
});
test('redirect to previous or alternate endpoint cannot be followed',async()=>{
 const result=await run(null,{status:302,headers:{location:previous}});assert.equal(result.outcome,'redirect_not_followed');assert.ok(!JSON.stringify(result).includes(previous));
});
test('envelope diagnostic classifies rejected prefixes without accepting or logging content',async()=>{
 for(const [body,prefix,root] of [
  ['<?xml version="1.0"?>\n<?xml-stylesheet href="PRIVATE_FIXTURE"?>\n<rss version="2.0"></rss>','processing_instruction','rss'],
  ['<!-- PRIVATE_FIXTURE -->\n<rss version="2.0"></rss>','comment','rss'],
  ['<!-- PRIVATE_FIXTURE --><?xml-stylesheet href="PRIVATE_FIXTURE"?><rss version="2.0"></rss>','mixed','rss'],
  ['<!DOCTYPE rss SYSTEM "PRIVATE_FIXTURE"><rss></rss>','none','doctype'],
  ['<rdf:RDF xmlns:rdf="PRIVATE_FIXTURE"></rdf:RDF>','none','rdf'],
  ['<atom:feed xmlns:atom="PRIVATE_FIXTURE"></atom:feed>','none','atom'],
  ['<html>PRIVATE_FIXTURE</html>','none','html'],
  ['<PRIVATE_FIXTURE/>','none','other_element'],
  ['PRIVATE_FIXTURE','none','no_root']]){
  const result=await run(body);assert.equal(result.outcome,'unexpected_xml_envelope');assert.deepEqual(result.envelopeHint,{prefix,root});assert.ok(!JSON.stringify(result).includes('PRIVATE_FIXTURE'));
 }
});
test('envelope diagnostic caps prologue inspection and does not follow incomplete markup',async()=>{
 for(const [body,prefix,root] of [
  ['<!--PRIVATE_FIXTURE','comment','incomplete_prefix'],
  ['<?PRIVATE_FIXTURE','processing_instruction','incomplete_prefix'],
  ['<!--PRIVATE_FIXTURE-->'.repeat(9)+'<rss></rss>','comment','prefix_limit'],
  ['<!--'+'x'.repeat(4096)+'--><rss></rss>','comment','incomplete_prefix']]){
  const result=await run(body);assert.equal(result.outcome,'unexpected_xml_envelope');assert.deepEqual(result.envelopeHint,{prefix,root});assert.ok(!JSON.stringify(result).includes('PRIVATE_FIXTURE'));
 }
});
