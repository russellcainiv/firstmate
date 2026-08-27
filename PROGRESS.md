# OMP Calm presentation port

- Source and accepted contract: `.pi/extensions/fm-calm.ts`, `.pi/extensions/lib/fm-calm-*.ts`, `docs/calm.md`, `docs/configuration.md` Pi and OMP Calm preference, and `tests/fm-calm-pi-extension.test.sh`, extended to supported OMP APIs.
- Exact Git custody: isolated worktree `/Users/russell/.treehouse/firstmate-8452a7/1/firstmate` on branch `fm/omp-calm-presentation`. Recovered pipeline head `64895027` is the parent of the pending review-defect follow-up. Do not reset or discard it.
- Failed run `01M120B0X6FS3V4FDVJ6GEM6HM` returned `custody_returned` after `no-mistakes axi sync --recover`. `branch_sync.next_action` is `run_pipeline`.
- Decisions: persist `config/calm` before mutating live Calm state; skip contested built-ins via `getAllTools` when available, including `session_start`/`session_switch` reload; hide owned tool shells by exact name/toolName or Firstmate watcher/branch labels, never a leading-word heuristic; store assistant presentation state in a WeakMap so long sessions can GC old components.
- Exact evidence: identity-hide and contested-reload follow-up is in the worktree. Focused OMP Calm exercise/max/resume/persist-fail paths passed after exposing fixture `name`/`toolName`.
- Blockers: none.
- Remaining gates: commit the follow-up, then `no-mistakes axi run`, PR, and green checks. Do not merge.
- Next executable action: `no-mistakes axi run` with the original OMP Calm port intent.
