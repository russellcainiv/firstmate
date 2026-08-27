# Calm mode

Calm is a Pi and Oh My Pi conversation presentation toggle.
It is off by default, and the last `/calm` choice persists for the effective Firstmate home across session starts and resumes.

While Calm is active and an agent run is under way, Calm replaces the host working presentation with a small animated boat, and no separate Calm status row is added.
The water fills the usable width in standard ANSI blue and the complete boat is standard ANSI yellow.
The boat is deliberately calm: it moves one column every 880ms, while the water ripples on its own faster cadence so the surface stays alive between boat steps.
Its mainsail is directional, showing `<|` while travelling right and `|>` while travelling left, and it flips on the exact frame the boat turns at either edge.
Every resize reflows the sprite without wrapping, and it disappears when the run settles, aborts, or fails.
Within one Pi session and Calm extension lifetime, the next working period resumes the boat from its last rendered column and travel direction rather than restarting at the left edge.
Hidden elapsed time does not advance the animation, and a resize while hidden clamps the frozen boat to the new width without changing its valid travel direction.
A fresh Pi session or new Calm extension lifetime starts at the normal initial position.
Very narrow terminals fall back to a smaller deterministic sprite.
While Calm is off, the host's stock working row is left exactly as the host renders it.
Calm hides collapsed thinking labels, mid-turn assistant working notes, the shells for the built-in tool names Calm owns, the `fm_watch_arm_pi` or `fm_watch_arm_omp` and `fm_branch_outcomes` tool shells, and canonically classified Firstmate operational user rows.
A mid-turn working note is assistant text in a message the model did not end its response with, identified by that message's own `stopReason` of `toolUse`, or of `length` with tool calls present.
Hiding it removes the narration a model emits alongside its tool calls, while the genuine reply that ends a response stays visible.
Text that is still streaming is never hidden, because suppressing it would also stop a genuine reply from streaming, so a working note is briefly visible before its row collapses.
The narration is hidden only from the live transcript presentation, and remains in the message, model context, session storage, and `/export` artifacts.
The operational inputs remain ordinary user-role messages, while each supported host's transcript layout renders their complete rows at zero height.
The session-start nudge remains on its existing non-displayed custom-message path.

Except for Pi's same-name built-in override collision described below, Calm changes presentation only.
Calm's built-in wrappers preserve execution behavior, and input delivery, ordering, model context, session storage, diagnostics, and `/export` and `/share` operation remain unchanged.
Every hidden Firstmate input remains available to the model and in serialized session data and exported artifacts.
Legacy operational custom messages remain in session data and Pi's sidebar tree, although the main HTML transcript may omit them.
Toggling Calm off restores ordinary rendering, and `Ctrl+O` expansion state is preserved.

Pi and OMP do not expose a global transcript filter through the supported extension APIs.
Expanded reasoning and its reserved spacing, user-bash rows, skill and summary rows, generic status notices, and other arbitrary custom-tool or extension rows remain visible.
Pi built-in tool images also remain visible because Pi does not expose an image-row renderer; OMP's built-in render slots cover the owned built-in tool row as a whole.
These are supported-API boundaries rather than hidden-content failures.

## Pi compatibility

Calm has no numeric Pi version minimum or maximum and never refuses Pi solely because its version is newer than a previously verified version.
The collapsed-thinking and operational-user-row presentation adapters probe the exact Pi API seam they patch when Calm loads.
If Pi removes one of those seams, Calm logs a diagnostic naming the unavailable adapter and skips only that adapter; `/calm`, the other adapter, and unrelated Pi extensions remain available.

Calm's built-in tool presentation (`bash`, `read`, `edit`, `write`, `grep`, `find`, `ls`) shares Pi's single, unmerged override slot per name with any other extension that overrides the same tool.
While the persisted Calm preference is off, Calm registers none of those overrides and therefore contests no built-in tool name.
The first time Calm turns on in a session that started off, it claims every built-in name no other extension already owns, leaves every contested tool intact and callable, and displays a prominent warning naming the tools it skipped.
Tool-call rows already on screen before that first toggle do not retroactively collapse; later rows for the names Calm claimed use Calm presentation.
When a session starts or reloads with Calm already on, Calm must instead register all seven overrides synchronously so Pi can render restored rows with them.
Pi provides no ownership check early enough for that load-time path, and the first registrant wins the complete tool definition.
If the other extension wins, a session-start console diagnostic names the tool and winning extension; if Calm wins, Pi does not expose the losing registration, so the other extension's override is unavailable and cannot be named.

## OMP compatibility

The OMP adapter is verified against the installed OMP 18.0.4 extension runtime and does not invent a Pi renderer API under a renamed package.
It probes OMP's exported `InteractiveMode.ensureLoadingAnimation`, `AssistantMessageComponent.updateContent`, `UserMessageComponent.render`, and `ToolExecutionComponent.render` seams, plus OMP's built-in tool-definition renderer slots.
If OMP removes one of those seams, Calm logs a diagnostic naming the unavailable adapter and skips only that adapter while leaving `/calm`, the other available adapters, and the primary OMP extensions running.
The working adapter replaces OMP's stock `loadingAnimation` in its existing `statusContainer` with the shared animated boat and restores the stock animation when Calm is turned off.
The assistant adapter passes a presentation copy without collapsed thinking or mid-turn narration into OMP's ordinary component layout, while the original assistant message remains untouched.
The user-row and tool-shell adapters return zero rendered lines only for classified Firstmate operational rows, owned built-in tool shells, `fm_watch_arm_omp`, and `fm_branch_outcomes`; turning Calm off delegates to OMP's original renderers and preserves each component's expansion state.
The OMP adapter reloads `config/calm` on `session_start` and `session_switch`, covering startup, resume, fork, new-session, and reload session replacement paths exposed by the installed runtime.
OMP's `registerTool` path is used only while Calm is active and wraps each stock built-in definition's existing execution and renderer functions; Firstmate watcher and branch tools are never replaced.
OMP exposes no global transcript renderer and no supported arbitrary-row filter, so unsupported rows remain subject to OMP's ordinary rendering.

[`calm-mode-feasibility.md`](calm-mode-feasibility.md) owns the version-scoped renderer taxonomy, built-in override constraints, and empirical evidence.
[`configuration.md`](configuration.md#pi-and-omp-calm-preference-configcalm) owns the persisted preference file and resolution rules.
`.pi/extensions/lib/fm-calm-policy.ts` owns the package-agnostic visibility policy, `.pi/extensions/lib/fm-calm-visibility.ts` owns the Pi entry adapter, `.pi/extensions/lib/fm-calm-operational-user-layout.ts` owns the Pi zero-height operational-user row adapter, `.omp/extensions/fm-calm.ts` owns OMP-specific renderer seams and persistence wiring, and `.pi/extensions/lib/fm-calm-working-ship.ts` owns the shared animated working presentation.

Regression entry points:

```sh
tests/fm-calm-pi-extension.test.sh
tests/fm-calm-omp-extension.test.sh
tests/fm-pi-branch-extension.test.sh
tests/fm-pi-primary-types.test.sh
FM_PI_LIVE_E2E=1 tests/fm-pi-primary-live-e2e.test.sh
```
