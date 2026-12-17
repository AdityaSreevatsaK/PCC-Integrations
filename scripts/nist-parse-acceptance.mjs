// One public parse acceptance, not a production policy, writer, or schedule.
import {preparePublicRefresh,FEEDS} from '../src/public-intelligence/public-feeds.ts';
import {checkPublicV2Refresh} from '../src/public-intelligence/v2-projection.ts';
const verified=new Map([
 ['https://www.nist.gov/news-events/news/2026/12/proposed-nice-framework-components-v230-updates-open-public-comment',{title:'Proposed NICE Framework Components v2.3.0 Updates Open for Public Comment',date:'2026-12-16'}],
 ['https://www.nist.gov/news-events/news/2026/12/nist-drafts-updated-super-intelligence-risk-management-framework-seeks',{title:'NIST Drafts Updated Super Intelligence Risk Management Framework, Seeks Public Comment',date:'2026-12-09'}],
 ['https://www.nist.gov/news-events/news/2026/12/nist-finalizes-update-privacy-framework-releases-version-11',{title:'NIST Finalizes Update to Privacy Framework, Releases Version 1.1',date:'2026-12-08'}],
]);
const started=Date.now(),policy={source:'nist-it',revision:1,validUntil:new Date(started+60000).toISOString(),display:true,store:true,firstPartyMetadataOnly:true,allowFetch:true,allowAI:false};
const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
let requests=0,status=null,phase='candidate_unavailable';const diagnostics=[];
try{
 const candidate=await preparePublicRefresh('nist-it',policy,null,Date.now,controller.signal,async(url,init)=>{
  if(++requests!==1||url!==FEEDS['nist-it'].url)throw Error('UNAVAILABLE');
  const response=await fetch(url,init);status=response.status;return response;
 },url=>verified.has(url),event=>{if(diagnostics.length<4)diagnostics.push(event);});
 if(!candidate)throw Error('UNAVAILABLE');
 phase='candidate_digest_or_policy_denied';
 const checked=await checkPublicV2Refresh(candidate,policy,null,new Date().toISOString());
 if(!checked||controller.signal.aborted||requests!==1)throw Error('UNAVAILABLE');
 phase='verified_title_date_mismatch';
 const {items}=JSON.parse(checked.row.snapshotJson);
 if(!Array.isArray(items)||items.length<1||items.some(h=>{const expected=verified.get(h.url);return !expected||h.title!==expected.title||h.date!==expected.date||h.source!=='nist-it';}))throw Error('UNAVAILABLE');
 console.log(JSON.stringify({source:'nist-it',httpStatus:status,requests,acceptedArticleCount:items.length,categories:[...new Set(items.map(h=>h.category))],snapshotBytes:new TextEncoder().encode(checked.row.snapshotJson).length,candidateDigest:checked.row.digest,scope:'validated public metadata candidate only; not admitted or persisted'}));
}catch{console.log(JSON.stringify({source:'nist-it',httpStatus:status,requests,acceptedArticleCount:0,outcome:phase,diagnostics,scope:'no candidate admitted'}));process.exitCode=1;}finally{clearTimeout(timer);}
