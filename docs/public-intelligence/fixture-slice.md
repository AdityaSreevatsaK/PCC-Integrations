# Disabled fixture metadata slice

This isolated TypeScript module has no live transport, real endpoint, scheduler, database, UI or model integration. The default policy is disabled; only the explicitly enabled synthetic fixture mode and reserved example host are accepted. No new package dependencies or workflows. The six category identifiers are preserved. Source coverage is always partial or unknown; festival/event retrieval is not implemented and event coverage is unknown. The reserved `festival.event` rule identifier is compatible with the shared semantic grammar, not a notification implementation.

Run from repository root with Node 22.16.0 and TypeScript 5.8.3 already available:

```sh
node --experimental-strip-types --disable-warning=ExperimentalWarning --test tests/public-intelligence/fixture-adapter.test.mjs
tsc -p tests/public-intelligence/tsconfig.json
```

The adapter accepts a supplied synthetic JSON string, caps UTF-8 input at 32 KiB, limits batches to four records of at most 1 KiB after normalisation, checks exact fields, approved fixture URL, plain text, publication/observation and explicit event dates, and rejects conflicting identity/URL duplicates. A 48-hour synthetic publication window and modern Asia/Kolkata civil-date configuration are test constraints, not an approved production editorial policy or historical calendar implementation. It does not fetch URLs or call an AI model. Policy must be trusted server configuration, revisioned, time-bounded, permit display and storage, and forbid AI. The module has no enablement mechanism for a live provider.

The returned snapshot is a candidate for the main application's guarded atomic publication, not a persisted record or proof of successful scheduling. The cache projector accepts trusted storage values, revalidates the shape and current rights, returns at most six headline references and no fabricated event references, preserves original timestamps when stale, and returns unavailable/null when cache or policy is invalid. A source failure is supplied by the trusted scheduler; the read path itself has no I/O. The projection is structurally compatible with the shared freshness/coverage/data contract; extra safe reason and last verified success metadata require main registry/DTO integration. The caller must enforce owner authorisation, data size before decoding, trusted persistence, current policy, immutable daily publication, actual Worker/D1 atomicity and quota controls. No runtime, source-rights, regional calendar or production acceptance is implied by these tests.
