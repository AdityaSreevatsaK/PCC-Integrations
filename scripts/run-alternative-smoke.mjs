// Invoke only on the single reviewed public runner, after exact clearance.
import {probeAlternative} from './public-feed-diagnostics.mjs';
const result=await probeAlternative();
console.log(JSON.stringify(result));
if(result.outcome!=='bounded_rss_envelope')process.exitCode=1;
