// One new publisher-advertised alternative, connectivity only; no admission or fallback.
const endpoint='https://www.nist.gov/news-events/information%20technology/rss.xml';
const cap=128*1024, deadline=8000;
const accept='application/rss+xml, application/xml, text/xml';
const tls=new Set(['CERT_HAS_EXPIRED','DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_TLS_CERT_ALTNAME_INVALID','EPROTO']);
function retryAfter(value,now){
 if(typeof value!=='string'||value.length>64)return null;
 if(/^\d{1,10}$/.test(value))return Number(value);
 if(!/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value))return null;
 const time=Date.parse(value);return Number.isFinite(time)&&new Date(time).toUTCString()===value?Math.max(0,Math.ceil((time-now)/1000)):null;
}
function transportFailure(error,signal){
 if(signal.aborted||error?.name==='AbortError'||error?.name==='TimeoutError')return 'deadline_or_abort';
 const code=error?.cause?.code??error?.code;
 if(code==='ENOTFOUND'||code==='EAI_AGAIN')return 'dns_failure';
 if(tls.has(code)||typeof code==='string'&&code.startsWith('ERR_SSL_'))return 'tls_failure';
 if(['ECONNRESET','ECONNREFUSED','ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET'].includes(code))return 'connection_failure';
 return 'transport_failure';
}
export async function probeAlternative(fetcher=fetch,clock=Date.now){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),deadline);
 let response,reader,bytes=0,status=null,phase='transport';
 const result=(outcome,extra={})=>({source:'nist-it',status,decodedBytes:Math.min(bytes,cap),outcome,...extra});
 try{
  response=await fetcher(endpoint,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',headers:{Accept:accept},signal:controller.signal});
  status=response.status;
  if(status===429||status===503)return result(status===429?'rate_limited':'service_unavailable',{retryAfterSeconds:retryAfter(response.headers.get('retry-after'),clock()),retry:'defer_no_automatic_retry'});
  if(status>=300&&status<400||response.redirected||response.type==='opaqueredirect')return result('redirect_not_followed');
  if(!response.ok)return result('http_failure');
  if(response.url!==endpoint)return result('unexpected_endpoint');
  if(!/^\s*(?:application\/(?:rss\+xml|xml)|text\/xml)(?:\s*;|\s*$)/i.test(response.headers.get('content-type')??''))return result('unexpected_media_type');
  const size=response.headers.get('content-length');
  if(size!==null&&(!/^\d+$/.test(size)||Number(size)>cap))return result('declared_size_exceeds_cap');
  if(!response.body)return result('missing_body');
  reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let head='';
  for(;;){phase='body';const part=await reader.read();if(controller.signal.aborted)return result('deadline_or_abort');if(part.done)break;bytes+=part.value.byteLength;if(bytes>cap){controller.abort();return result('decoded_size_exceeds_cap');}phase='decode';const text=decoder.decode(part.value,{stream:true});if(head.length<4096)head=(head+text).slice(0,4096);}
  phase='decode';const tail=decoder.decode();if(head.length<4096)head=(head+tail).slice(0,4096);
  const root=head.replace(/^\uFEFF?\s*(?:<\?xml\s+[^?]*\?>)?\s*/,'');
  return result(/^<rss(?:\s|>)/.test(root)?'bounded_rss_envelope':'unexpected_xml_envelope');
 }catch(error){return result(controller.signal.aborted?'deadline_or_abort':phase==='decode'?'utf8_decode_failure':phase==='body'?'body_read_failure':transportFailure(error,controller.signal));}
 finally{clearTimeout(timer);try{if(reader){await reader.cancel();reader.releaseLock();}else if(response?.body)await response.body.cancel();}catch{/* no error details or response bytes in logs */}}
}
