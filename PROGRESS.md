# OMP Calm presentation port

- Source and accepted contract: `.pi/extensions/fm-calm.ts`, `.pi/extensions/lib/fm-calm-*.ts`, `docs/calm.md`, `docs/configuration.md` Pi and OMP Calm preference, and `tests/fm-calm-pi-extension.test.sh`, extended to supported OMP APIs.
- Exact Git custody: isolated worktree `/Users/russell/.treehouse/firstmate-8452a7/1/firstmate` on branch `fm/omp-calm-presentation`.
- Recovered pipeline review-fix commit `8e930267` remains at `nm/omp-calm-review-fix-8e930267`; it was not adopted over the ship head.
- Failed run `01M11X03T96MARQ4J9P4D2ZB3M` returned `user_owned` after the review-fix agent timed out. The four parked auto-fix defects were implemented on the ship head instead of waiting for another 30-minute silent fixer.
- Decisions: persist `config/calm` before mutating live Calm state; skip contested built-ins via `getAllTools` when available; hide owned tool shells by exact name/token/label identity rather than substring; store assistant presentation state in a WeakMap so long sessions can GC old components.
- Exact evidence: `tests/fm-calm-omp-extension.test.sh` is green against installed OMP, including persist-failure, unowned pulse-tool visibility, restoration, and `/calm` toggle. `bun build` of `.omp/extensions/fm-calm.ts` succeeded.
- Blockers: none.
- Remaining gates: no-mistakes validation, PR, and green checks. Do not merge.
- Next executable action: commit the review-defect fixes and run `no-mistakes axi run`.
