# Implementation review — Lumeire-Restaurant-Application-

Reviewed 2 January 2027. Based on [existing draft #1](https://github.com/JSR2406/Lumeire-Restaurant-Application-/pull/1) at `3d8cf35d115eae482ee49210ed41f069176258fd`. This follow-up is a review branch, not a production release.

## Architecture and intended workflow
Next.js routes → in-process bounded capability workspace → deterministic UTC slot and capacity rules; preview-only holds/replay IDs/tombstones. Legacy real confirmations disabled.

## Changes in this follow-up
Add exact-expiry and duplicate cookie regression tests to check both isolated workspaces remain unchanged. Review-only locked CI also builds Next application and runs loopback built-route smoke.

## Quality-assurance commands and evidence
`npm ci --ignore-scripts --no-audit --no-fund`, `npm test`, `npm run build -- --webpack`, `npm run test:smoke`. Prior PR reported six synthetic tests, build and HTTP smoke; new test validates exact 1h expiry and duplicate cookies.

Do not interpret earlier PR-reported local results as this new branch's test outcome. For this follow-up consult the exact-head GitHub Actions status, or run the commands locally if CI is unavailable. Do not enable provider credentials, use existing production records, or publish while verifying.

## Remaining implementation and release gates
Durable storage/transactional idempotency, identity, table inventory and restaurant timezone, verified provider rotation, actual host/proxy policies and load tests. Independent workspaces do not enforce shared restaurant capacity.

No blanket LangChain, LangGraph, RAG, MCP, A2A or LLM insertion is justified by this application's existing deterministic workflow. Introduce a new AI feature only when an explicit requirement, data contract, evaluation and authorization establish its value.

## Rollback
This proposal does not merge to main or mutate deployed resources. Review the commits and CI before accepting. Reject/close this stacked draft to retain the earlier implementation.
