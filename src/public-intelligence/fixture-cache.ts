/** Pure synthetic cache boundary. Authority and prior bytes must come from trusted storage. */
import { SOURCE_ID, ingestFixture, projectCachedBriefing, type Policy, type Context, type Snapshot, type BriefingProjection } from './fixture-adapter.ts';

const MAX_CACHE_BYTES = 32 * 1024;
const encoder = new TextEncoder();
export type CacheAuthority = Readonly<{
  scopeId: string;
  authorityEpoch: number;
  purgeEpoch: number;
  recoveryEpoch: number;
  reconciled: boolean;
  revoked: boolean;
  purgedThroughLocalDate: string | null;
  policyRevisionFloor: number;
  policy: Policy;
}>;
export type CacheReadContext = Readonly<{ localDate: string; now: string; runFailed: boolean }>;
export type CacheWriteResult =
  | Readonly<{ status: 'accepted'; expectedPrior: string | null; record: string }>
  | Readonly<{ status: 'unchanged' }>
  | Readonly<{ status: 'blocked' | 'invalid' | 'conflict'; reason: 'AUTHORITY' | 'POLICY' | 'PURGED' | 'CACHE' | 'PAYLOAD' | 'ORDER' }>;
type RecordEnvelope = Readonly<{
  version: 1; scopeId: string; authorityEpoch: number; purgeEpoch: number;
  recoveryEpoch: number; policy: Policy; snapshot: Snapshot;
}>;
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const exact = (v: unknown, keys: readonly string[]): v is Record<string, unknown> => obj(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const scope = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v) && !/[^A-Za-z0-9_-]/.test(v);
function instant(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)) return false;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && d.toISOString() === v;
}
const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && instant(`${v}T00:00:00.000Z`);
// Validate revision identity, not display permission; disabled/expired policies may be authoritative revocations.
function policyValue(v: unknown): Policy | null {
  if (!exact(v, ['mode','enabled','sourceId','revision','validUntil','display','store','ai']) ||
      (v.mode !== 'disabled' && v.mode !== 'synthetic') || typeof v.enabled !== 'boolean' ||
      v.sourceId !== SOURCE_ID || !positive(v.revision) || !instant(v.validUntil) ||
      typeof v.display !== 'boolean' || typeof v.store !== 'boolean' || v.ai !== false) return null;
  return Object.freeze({mode:v.mode, enabled:v.enabled, sourceId:SOURCE_ID, revision:v.revision,
    validUntil:v.validUntil, display:v.display, store:v.store, ai:false});
}
/** Floor and next policy are supplied by current independent authority, never a restored cache. */
export function acceptCachePolicy(previous: unknown, next: unknown, floor: number): Policy | null {
  const n = policyValue(next);
  if (!n || !positive(floor) || n.revision !== floor) return null;
  if (previous === null) return n;
  const p = policyValue(previous);
  if (!p || p.revision > n.revision || (p.revision === n.revision && JSON.stringify(p) !== JSON.stringify(n))) return null;
  return n;
}
function authorityPolicy(a: unknown): Policy | null {
  if (!exact(a, ['scopeId','authorityEpoch','purgeEpoch','recoveryEpoch','reconciled','revoked','purgedThroughLocalDate','policyRevisionFloor','policy']) ||
      !scope(a.scopeId) || !positive(a.authorityEpoch) || !positive(a.purgeEpoch) || !positive(a.recoveryEpoch) ||
      a.reconciled !== true || a.revoked !== false || !(a.purgedThroughLocalDate === null || date(a.purgedThroughLocalDate)) || !positive(a.policyRevisionFloor)) return null;
  return acceptCachePolicy(null, a.policy, a.policyRevisionFloor);
}
function decode(bytes: unknown): RecordEnvelope | null {
  if (typeof bytes !== 'string' || bytes.length > MAX_CACHE_BYTES || encoder.encode(bytes).byteLength > MAX_CACHE_BYTES) return null;
  let v: unknown;
  try { v = JSON.parse(bytes); } catch { return null; }
  if (!exact(v, ['version','scopeId','authorityEpoch','purgeEpoch','recoveryEpoch','policy','snapshot']) ||
      v.version !== 1 || !scope(v.scopeId) || !positive(v.authorityEpoch) || !positive(v.purgeEpoch) || !positive(v.recoveryEpoch)) return null;
  const p = policyValue(v.policy);
  if (!p || !obj(v.snapshot) || !date(v.snapshot.localDate) || !instant(v.snapshot.generatedAt)) return null;
  // Delegate snapshot/record validation to the existing projector; historical policy here is only structural evidence, not current display authority.
  const check = projectCachedBriefing(v.snapshot, {localDate:v.snapshot.localDate, now:v.snapshot.generatedAt, runFailed:false}, p);
  if (check.data === null) return null;
  return {version:1, scopeId:v.scopeId, authorityEpoch:v.authorityEpoch, purgeEpoch:v.purgeEpoch,
    recoveryEpoch:v.recoveryEpoch, policy:p, snapshot:v.snapshot as Snapshot};
}
function sameAuthority(r: RecordEnvelope, a: CacheAuthority): boolean {
  return r.scopeId === a.scopeId && r.authorityEpoch === a.authorityEpoch && r.purgeEpoch === a.purgeEpoch && r.recoveryEpoch === a.recoveryEpoch;
}
function purged(localDate: string, a: CacheAuthority): boolean {
  return a.purgedThroughLocalDate !== null && localDate <= a.purgedThroughLocalDate;
}
const unavailable = (safeReason: BriefingProjection['safeReason']): BriefingProjection => ({freshness:{status:'unavailable',observedAt:null}, coverage:'unknown', data:null, safeReason, lastVerifiedSuccess:null});
/** Read only. Default denies; returned projection is a new value, not a mutable reference to persisted bytes. */
export function readFixtureCache(bytes: unknown, ctx: CacheReadContext, authority: CacheAuthority | null = null): BriefingProjection {
  const policy = authorityPolicy(authority);
  if (!policy || authority === null) return unavailable('POLICY_DENIED');
  // Check current rights and context before inspecting any cache bytes.
  const empty = projectCachedBriefing(null, ctx, policy);
  if (empty.safeReason !== 'NO_CACHE' || bytes === null) return empty;
  const record = decode(bytes);
  if (!record) return unavailable('INVALID_CACHE');
  if (!sameAuthority(record, authority) || purged(record.snapshot.localDate, authority) ||
      !acceptCachePolicy(record.policy, policy, authority.policyRevisionFloor) || record.policy.revision !== policy.revision) return unavailable('POLICY_DENIED');
  return projectCachedBriefing(record.snapshot, ctx, policy);
}
/** Plan one immutable daily write. Caller must atomically recheck current authority, policy, fence and expectedPrior; this is not a transaction. */
export function planFixtureCacheWrite(prior: string | null, payload: string, ctx: Context, authority: CacheAuthority | null = null): CacheWriteResult {
  const policy = authorityPolicy(authority);
  if (!policy || authority === null) return {status:'blocked',reason:'AUTHORITY'};
  const ingested = ingestFixture(payload, ctx, policy);
  if (ingested.status !== 'ok') return ingested.status === 'disabled' || ingested.status === 'policy_denied' ? {status:'blocked',reason:'POLICY'} : {status:'invalid',reason:'PAYLOAD'};
  const snapshot = ingested.snapshot;
  if (purged(snapshot.localDate, authority)) return {status:'blocked',reason:'PURGED'};
  const current = prior === null ? null : decode(prior);
  if (prior !== null && !current) return {status:'invalid',reason:'CACHE'};
  if (current && (!sameAuthority(current, authority) || purged(current.snapshot.localDate, authority))) return {status:'blocked',reason:'AUTHORITY'};
  if (current && !acceptCachePolicy(current.policy, policy, authority.policyRevisionFloor)) return {status:'blocked',reason:'POLICY'};
  const envelope: RecordEnvelope = {version:1,scopeId:authority.scopeId,authorityEpoch:authority.authorityEpoch,purgeEpoch:authority.purgeEpoch,recoveryEpoch:authority.recoveryEpoch,policy,snapshot};
  const record = JSON.stringify(envelope);
  if (encoder.encode(record).byteLength > MAX_CACHE_BYTES) return {status:'invalid',reason:'CACHE'};
  if (current) {
    if (snapshot.localDate < current.snapshot.localDate) return {status:'conflict',reason:'ORDER'};
    if (snapshot.localDate === current.snapshot.localDate) return prior === record ? {status:'unchanged'} : {status:'conflict',reason:'ORDER'};
  }
  return Object.freeze({status:'accepted',expectedPrior:prior,record});
}
