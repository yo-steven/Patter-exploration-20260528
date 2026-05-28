# Patter-exploration-20260528

This repo is a learning experiment by Steven Li based on [PatterAI/Patter](https://github.com/PatterAI/Patter).

It is not affiliated with the original project. It records one day's experiment with the codebase.

## What's different from upstream

Added one file:

- `libraries/typescript/tests/unit/first_message_pacing.test.ts` — new TypeScript unit test (94 lines, no production code changes).

The test covers three scenarios:
1. Barge-in during first message cancels pending audio chunks and stops the iterator.
2. Echoed marks from the carrier slide the window and let the next chunk go out.
3. Telnyx fallback pacing uses `setTimeout` and sends chunks without marks.

No production files were modified. The change only improves test coverage.

## Status

This repo is not maintained. Issues filed here will not be addressed. If you want the maintained version of the project, use [the upstream repo](https://github.com/PatterAI/Patter).

If something here is useful, port it upstream yourself or open an issue on the upstream repo with a link to this work.

The original project workflow files are stored in `UPSTREAM_WORKFLOWS_DISABLED/` for reference. They are not active in this snapshot.

## License

The original LICENSE file is preserved verbatim in this repository.

## Upstream attribution

Original project: PatterAI/Patter
Upstream commit at fork time: d253ec8bc57f941ff4c53c43cb29667be4853b95
