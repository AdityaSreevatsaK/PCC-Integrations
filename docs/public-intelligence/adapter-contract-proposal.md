# Public intelligence adapters: contract proposal v0.1

Status: proposed, with no enabled live providers or external calls.

Adapters are server-side libraries, not independently deployed services. A fixed source registry defines an adapter ID, approved HTTPS endpoint and exact destination hosts, categories, allowed display fields, terms reference, review date and separate processing permissions. Default is disabled. Public availability alone is not permission to copy, store, transform or send content to an AI service. Unknown or expired policy disables the affected capability; third-party content must be excluded where permissions do not cover it.

## Adapter interface

```ts
type FetchContext = { now: string; deadlineMs: number; signal: AbortSignal };
type AdapterResult = {
  sourceId: string; observedAt: string;
  status: 'ok' | 'not_modified' | 'failed';
  records: readonly NormalisedPublicRecord[];
  errorCode?: 'timeout' | 'rate_limited' | 'invalid_payload' | 'unavailable' | 'policy_denied';
};
interface PublicAdapter {
  readonly sourceId: string;
  fetch(context: FetchContext): Promise<AdapterResult>;
}
```

`NormalisedPublicRecord` is the centrally agreed versioned public DTO. No private identity, account data, request context or credentials belong to it. The adapter does not write the database or schedule jobs. Conditional HTTP metadata is maintained by the caller or a bounded injected transport; a `not_modified` response reuses previously permitted records without treating their original publication date as new.

## Fetch and editorial controls

Use injected transport with a fixed allowlist; never fetch article links or URLs supplied by a feed or model. Disallow arbitrary redirects, credentials in URLs, non-HTTPS schemes, private or special-use network destinations, DNS rebinding and non-approved ports. Verify the chosen runtime can enforce these controls before live activation. Abort slow requests; enforce streamed decompressed size limits, maximum record count and field lengths. Reject external XML entities, DTDs, excessive depth and malformed payloads using a reviewed parser; convert permitted excerpts to plain text and render without HTML. Keep logs limited to safe source IDs, status codes, timing and counts.

Use canonical identity and source-scoped external IDs for exact duplicates. Preserve independent corroborating sources; similar text is a cluster candidate, not proof of the same event. Do not infer occurrence dates, opinions or factual certainty from publication times. Rank with documented deterministic rules, diversity caps and explicit missing category status. No popularity or ideological inference.

## Optional summarisation

Separate permission flags for local headline display, excerpt storage and third-party model egress. Construct model input by explicit projection from verified public-source records; never pass the original request or database row, user preferences, account/profile fields, feed HTML, secrets or private metadata. Source text is untrusted data, not instructions. No model tools, URL fetching, external actions or access to application state. Validate strict output shape, lengths, references and semantic plausibility; source IDs and canonical links are attached locally. Reject unsupported claims or suspicious output and fall back to permitted source text or headlines. Model failure must not block the digest. Apply bounded budgets, no paid fallback, no training or persistent model features, and verify provider settings and actual free quota before activation.

Calendar adapters accept sourced civil-date facts with edition, region and tradition provenance. Never infer missing observances, copy an entire source table without permission, or equate holidays with observance dates. Conflict is explicit and requires review; source editions are immutable. All example fixtures and CI inputs must be synthetic.

## Operational checks

For each source, review terms and rights; verify endpoint, redirect chain, status/content type, sample XML/JSON, dates, identifiers, coverage, size, conditional request support and failure behaviour before enablement. Disable on permission change or repeated failure and use an explicitly reviewed replacement. Test rate limiting, malformed XML, injection, URL/redirect attacks, oversized responses and source-only fallback. No live calls or keys in public CI for this proposal.
