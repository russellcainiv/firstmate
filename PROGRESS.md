# OMP Calm presentation port

- Source and accepted contract: `.pi/extensions/fm-calm.ts`, `.pi/extensions/lib/fm-calm-*.ts`, `docs/calm.md`, `docs/configuration.md` Pi and OMP Calm preference, and `tests/fm-calm-pi-extension.test.sh`, extended to supported OMP APIs.
- Exact Git custody: isolated worktree `/Users/russell/.treehouse/firstmate-8452a7/1/firstmate` on branch `fm/omp-calm-presentation`; HEAD `1ecfbb8` (`feat(omp): add Calm presentation toggle`).
- Recovered pipeline review-fix commit `8e930267` is preserved at `nm/omp-calm-review-fix-8e930267` and `refs/no-mistakes/recover/01M1087S14Z9XDG97F2V4TJHFM`; it diverges from `39b7ec1` and was not adopted over HEAD.
- Failed no-mistakes run `01M1087S14Z9XDG97F2V4TJHFM` returned custody with `no-mistakes axi sync --recover --keep-local` after the missing recorded head was fetched from the local gate git store.
- Decisions: keep `1ecfbb8` as the ship head because it is the later complete OMP adapter with shared policy, restoration tests, and persistence coverage; retain `8e930267` as an anchored sibling rather than merging or resetting.
- Material changes on HEAD: `.omp/extensions/fm-calm.ts` owns the OMP adapter, `.pi/extensions/lib/fm-calm-policy.ts` shares policy with Pi, shared animation is package-agnostic, docs describe Pi and OMP, and `tests/fm-calm-omp-extension.test.sh` exercises the installed OMP runtime.
- Exact evidence: isolation path and top level both resolve to this worktree; `no-mistakes doctor` is green; `branch_sync.state=custody_returned` with `next_action.code=run_pipeline`.
- Blockers: none. ShellCheck and standalone OMP `tsc` remain environment limitations, not product blockers.
- Remaining gates: no-mistakes validation, PR, and green checks. Do not merge.
- Next executable action: `no-mistakes axi run` with the accepted Calm-port intent.
