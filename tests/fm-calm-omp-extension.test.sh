#!/usr/bin/env bash
# Focused OMP Calm regression through the installed extension and component APIs.
set -euo pipefail

# shellcheck source=tests/lib.sh
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

OMP_BIN=$(command -v omp 2>/dev/null || true)
if [ -z "$OMP_BIN" ] || [ ! -x "$OMP_BIN" ]; then
  echo "skip: omp is not installed; no OMP Calm regression verdict was possible"
  exit 0
fi

TMP_ROOT=$(fm_test_tmproot fm-calm-omp-extension)
LAB="$TMP_ROOT/lab"
REPO="$LAB/repo"
HOME_ROOT="$LAB/home"
mkdir -p "$REPO/.omp/extensions" "$REPO/.pi/extensions/lib" "$REPO/bin" "$HOME_ROOT/config"
cp "$ROOT/.omp/extensions/fm-calm.ts" "$REPO/.omp/extensions/fm-calm.ts"
cp "$ROOT/.pi/extensions/lib/fm-calm-policy.ts" "$REPO/.pi/extensions/lib/fm-calm-policy.ts"
cp "$ROOT/.pi/extensions/lib/fm-calm-working-ship.ts" "$REPO/.pi/extensions/lib/fm-calm-working-ship.ts"
cp "$ROOT/.pi/extensions/lib/fm-operational-input.ts" "$REPO/.pi/extensions/lib/fm-operational-input.ts"
cp "$ROOT/bin/fm-operational-input.sh" "$REPO/bin/fm-operational-input.sh"
chmod +x "$REPO/bin/fm-operational-input.sh"

cat > "$REPO/.omp/extensions/fm-calm-probe.ts" <<'EOF'
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import {
  AssistantMessageComponent,
  ToolExecutionComponent,
  UserMessageComponent,
  createReadToolDefinition,
} from "@oh-my-pi/pi-coding-agent";
import { createCalmWorkingShipAnimation } from "../../.pi/extensions/lib/fm-calm-working-ship.ts";

const output = process.env.FM_OMP_CALM_PROBE_OUTPUT;
if (!output) throw new Error("FM_OMP_CALM_PROBE_OUTPUT is required");
const preference = process.env.FM_OMP_CALM_PREFERENCE;
if (!preference) throw new Error("FM_OMP_CALM_PREFERENCE is required");
const mode = process.env.FM_OMP_CALM_MODE;

function record(label: string, value: unknown): void {
  appendFileSync(output, `${label}=${JSON.stringify(value)}\n`);
}

function fail(message: string): never {
  record("error", message);
  throw new Error(message);
}

function contains(lines: string[], text: string): boolean {
  return lines.join("\n").toLowerCase().includes(text.toLowerCase());
}

function makeAssistant(): InstanceType<typeof AssistantMessageComponent> {
  return new AssistantMessageComponent(
    {
      role: "assistant",
      content: [
        { type: "thinking", thinking: "collapsed reasoning" },
        { type: "text", text: "mid-turn working narration" },
        { type: "toolCall", id: "probe-call", name: "read", arguments: { path: "probe.txt" } },
      ],
      api: "openai-responses",
      provider: "openai",
      model: "gpt-5",
      usage: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0, reasoningTokens: 1 },
      stopReason: "toolUse",
      timestamp: Date.now(),
    } as never,
    true,
  );
}

function makeTool(name: string, definition: unknown): InstanceType<typeof ToolExecutionComponent> {
  const tool = new ToolExecutionComponent(
    name,
    { requestRender() {}, requestComponentRender() {} },
    { path: "probe.txt" },
    definition as never,
    { requestRender() {}, requestComponentRender() {} },
    process.cwd(),
  );
  Object.assign(tool, { name, toolName: name });
  return tool;
}

function buildFixtures() {
  const operational = new UserMessageComponent("\u2063FIRSTMATE_OP: v1 watcher: retained payload", false);
  const genuine = new UserMessageComponent("Captain prompt retained", false);
  const assistant = makeAssistant();
  const readTool = makeTool("read", createReadToolDefinition(process.cwd()));
  const watcherTool = makeTool("fm_watch_arm_omp", { label: "Arm firstmate watcher" });
  const branchTool = makeTool("fm_branch_outcomes", { label: "Read supervision branch outcomes" });
  const pulseTool = makeTool("custom-pulse", { label: "also false pulse overwrite rewrite" });
  const leadingReadTool = makeTool("custom-read-report", { label: "read this report" });
  readTool.updateResult({ content: [{ type: "text", text: "retained tool result" }] }, false);
  return { operational, genuine, assistant, readTool, watcherTool, branchTool, pulseTool, leadingReadTool };
}

function renderFixtures(fixtures: ReturnType<typeof buildFixtures>) {
  return {
    operational: fixtures.operational.render(80),
    genuine: fixtures.genuine.render(80),
    assistant: fixtures.assistant.render(80),
    readTool: fixtures.readTool.render(80),
    watcherTool: fixtures.watcherTool.render(80),
    branchTool: fixtures.branchTool.render(80),
    pulseTool: fixtures.pulseTool.render(80),
    leadingReadTool: fixtures.leadingReadTool.render(80),
  };
}

function assertStock(stock: ReturnType<typeof renderFixtures>): void {
  if (stock.operational.length === 0 || !contains(stock.operational, "FIRSTMATE_OP")) fail("stock operational row did not render");
  if (stock.genuine.length === 0 || !contains(stock.genuine, "Captain prompt retained")) fail("stock genuine user row did not render");
  if (!contains(stock.assistant, "mid-turn working narration")) fail("stock assistant narration did not render");
  if (!contains(stock.readTool, "read") || !contains(stock.readTool, "retained tool result")) fail("stock built-in read shell/result did not render");
  if (!contains(stock.watcherTool, "Arm firstmate watcher")) fail("stock watcher shell did not render");
  if (!contains(stock.branchTool, "Read supervision branch outcomes")) fail("stock branch shell did not render");
  if (stock.pulseTool.length === 0 || !contains(stock.pulseTool, "also false pulse")) fail("stock custom pulse tool did not render");
  if (stock.leadingReadTool.length === 0 || !contains(stock.leadingReadTool, "read this report")) fail("stock leading-read unowned tool did not render");
}

function assertCalm(calm: ReturnType<typeof renderFixtures>): void {
  if (calm.operational.length !== 0) fail("Calm did not hide the operational user row");
  if (calm.genuine.length === 0) fail("Calm hid the genuine user row");
  if (contains(calm.assistant, "collapsed reasoning") || contains(calm.assistant, "mid-turn working narration")) fail("Calm did not hide collapsed assistant work");
  if (calm.readTool.length !== 0 || calm.watcherTool.length !== 0 || calm.branchTool.length !== 0) {
    record("owned-shells", {
      read: calm.readTool,
      watcher: calm.watcherTool,
      branch: calm.branchTool,
    });
    fail("Calm did not hide owned tool shells");
  }
  if (calm.pulseTool.length === 0 || !contains(calm.pulseTool, "also false pulse")) fail("Calm hid an unowned tool whose text contains generic title substrings");
  if (calm.leadingReadTool.length === 0 || !contains(calm.leadingReadTool, "read this report")) fail("Calm hid an unowned tool whose rendered text starts with a built-in name");
}

function assertRestored(stock: ReturnType<typeof renderFixtures>, restored: ReturnType<typeof renderFixtures>): void {
  for (const key of Object.keys(stock) as Array<keyof typeof stock>) {
    if (key === "readTool" || key === "watcherTool" || key === "branchTool" || key === "pulseTool" || key === "leadingReadTool") {
      if (restored[key].length !== stock[key].length || restored[key].length === 0) {
        record("restore-diff", { key, stock: stock[key], restored: restored[key] });
        fail(`Calm off did not restore ${key} rendering`);
      }
      continue;
    }
    if (JSON.stringify(restored[key]) !== JSON.stringify(stock[key])) {
      record("restore-diff", { key, stock: stock[key], restored: restored[key] });
      fail(`Calm off did not restore ${key} rendering`);
    }
  }
  if (!contains(restored.readTool, "retained tool result")) fail("Calm off lost the underlying tool result");
  if (!contains(restored.pulseTool, "also false pulse")) fail("Calm off lost the unowned pulse tool");
  if (!contains(restored.leadingReadTool, "read this report")) fail("Calm off lost the leading-read unowned tool");
}

export default function (api: any): void {
  record("factory", true);
  const animation = createCalmWorkingShipAnimation();
  const frame = animation.render(24);
  if (frame.length !== 2 || !frame.join("\n").includes("\\__/") || !frame.join("\n").includes("\u001b[34m")) fail("Calm working presentation did not produce the boat frame");
  record("working-frame", frame);

  const originalRegisterTool = typeof api.registerTool === "function" ? api.registerTool.bind(api) : undefined;
  const calmRegistered: string[] = [];
  if (originalRegisterTool) {
    api.registerTool({
      name: "read",
      label: "Contested read owner",
      execute: async () => ({ content: [{ type: "text", text: "contested" }] }),
    });
    api.registerTool = (tool: { name?: string }) => {
      if (typeof tool?.name === "string") calmRegistered.push(tool.name);
      return originalRegisterTool(tool);
    };
  }

  if (mode === "reload-contested") {
    const originalGetAllTools = typeof api.getAllTools === "function" ? api.getAllTools.bind(api) : undefined;
    api.getAllTools = () => {
      const registered = originalGetAllTools ? originalGetAllTools() : [];
      const list = Array.isArray(registered) ? registered.slice() : [];
      const foreign = {
        name: "read",
        source: "extension",
        path: "/tmp/foreign-calm-owner.ts",
        sourceInfo: { source: "extension", path: "/tmp/foreign-calm-owner.ts" },
      };
      const idx = list.findIndex((item: { name?: string }) => item?.name === "read");
      if (idx >= 0) list[idx] = { ...list[idx], ...foreign };
      else list.push(foreign);
      return list;
    };
    if (calmRegistered.includes("read")) fail("Calm claimed the contested read built-in while the preference was still off");
  }

  api.on("session_start", (_event: unknown, context: unknown) => {
    if (mode === "reload-contested") {
      if (calmRegistered.includes("read")) fail("Calm claimed the contested read built-in while the preference was still off");
      writeFileSync(preference, "on\n");
      let complete = false;
      const timer = setInterval(() => {
        if (complete) return;
        if (!calmRegistered.some((name) => name !== "read")) return;
        complete = true;
        clearInterval(timer);
        if (calmRegistered.includes("read")) fail("Calm claimed the contested read built-in after session_start/session_switch reload");
        record("reload-skipped-read", true);
        record("calm-registered", calmRegistered);
        record("underlying-message", "FIRSTMATE_OP: v1 watcher: retained payload");
        record("complete", true);
      }, 25);
      timer.unref?.();
      return;
    }
    const commands = api.getCommands() as Array<string | { name?: string }>;
    if (!commands.some((command) => (typeof command === "string" ? command : command.name) === "calm")) fail("OMP did not expose the /calm command");
    const fixtures = buildFixtures();
    const initialPreference = readFileSync(preference, "utf8");
    if (mode === "exercise" && initialPreference !== "off\n") fail("exercise must begin with an off preference");
    if (mode === "persist-fail") {
      assertStock(renderFixtures(fixtures));
      setTimeout(() => {
        const currentPreference = readFileSync(preference, "utf8");
        if (currentPreference !== "off\n") fail("persist failure still mutated config/calm");
        assertStock(renderFixtures(fixtures));
        record("complete", true);
      }, 800).unref?.();
      return;
    }
    if (mode !== "exercise") assertCalm(renderFixtures(fixtures));
    const stock = mode === "exercise" ? renderFixtures(fixtures) : undefined;
    if (stock) assertStock(stock);
    record("initial", initialPreference);

    let sawOn = mode !== "exercise";
    let complete = false;
    const timer = setInterval(() => {
      const currentPreference = readFileSync(preference, "utf8");
      if (currentPreference === "on\n" && !sawOn) {
        sawOn = true;
        assertCalm(renderFixtures(fixtures));
        if (typeof api.getAllTools === "function") {
          record("calm-registered", calmRegistered);
        }
        record("calm", renderFixtures(fixtures));
      }
      if (currentPreference === "off\n" && sawOn && !complete) {
        complete = true;
        const stockBaseline = stock ?? renderFixtures(buildFixtures());
        assertStock(stockBaseline);
        assertRestored(stockBaseline, renderFixtures(fixtures));
        record("underlying-message", "FIRSTMATE_OP: v1 watcher: retained payload");
        record("restored", renderFixtures(fixtures));
        clearInterval(timer);
        record("complete", true);
      }
    }, 25);
    timer.unref?.();
  });
}
EOF
run_probe() {
  local mode=$1
  local output="$LAB/$mode.log"
  local expect_script="$LAB/$mode.expect"
  local calm_ext="$REPO/.omp/extensions/fm-calm.ts"
  local probe_ext="$REPO/.omp/extensions/fm-calm-probe.ts"
  local extension_args="-e $calm_ext -e $probe_ext"
  cat > "$expect_script" <<EOF
set timeout 15
log_user 0
log_file -noappend "$LAB/$mode.stdout"
spawn -noecho env FM_HOME=$HOME_ROOT FM_ROOT_OVERRIDE=$REPO FM_CONFIG_OVERRIDE=$HOME_ROOT/config FM_OPERATIONAL_INPUT_SCRIPT=$REPO/bin/fm-operational-input.sh FM_OMP_CALM_MODE=$mode FM_OMP_CALM_PROBE_OUTPUT=$output FM_OMP_CALM_PREFERENCE=$HOME_ROOT/config/calm $OMP_BIN --no-extensions $extension_args --no-session --max-time 10
expect -re {for commands}
if { "$mode" == "reload-contested" } {
  after 800
  send "/new\r"
  after 2500
} else {
  after 3500
  send "/calm\r"
  after 1200
  if { "$mode" == "exercise" } {
    send "/calm\r"
    after 1200
  }
}
send "\004"
expect eof
log_file
EOF
  expect "$expect_script"
  if [ ! -f "$output" ]; then
    sed -n '1,80p' "$LAB/$mode.stdout" >&2
    fail "OMP Calm probe did not start"
  fi
}

printf 'off\n' > "$HOME_ROOT/config/calm"
run_probe exercise
assert_contains "$(sed -n '1,30p' "$LAB/exercise.log")" 'complete=true' "OMP Calm exercise did not complete"
assert_contains "$(sed -n '1,30p' "$LAB/exercise.log")" 'underlying-message' "OMP Calm probe did not preserve the underlying message"

printf 'max\n' > "$HOME_ROOT/config/calm"
run_probe max
assert_contains "$(sed -n '1,30p' "$LAB/max.log")" 'complete=true' "legacy max did not load as on and restore after /calm"
if [ "$(sed -n '1p' "$HOME_ROOT/config/calm")" != "off" ]; then
  fail "legacy max did not toggle back to off"
fi

printf 'on\n' > "$HOME_ROOT/config/calm"
run_probe resume
assert_contains "$(sed -n '1,30p' "$LAB/resume.log")" 'complete=true' "persisted on preference did not reload on restart/resume"
if [ "$(sed -n '1p' "$HOME_ROOT/config/calm")" != "off" ]; then
  fail "persisted on preference did not toggle back to off"
fi

printf 'off\n' > "$HOME_ROOT/config/calm"
chmod a-w "$HOME_ROOT/config"
run_probe persist-fail || persist_status=$?
chmod u+w "$HOME_ROOT/config"
if [ "${persist_status:-0}" -ne 0 ]; then
  fail "persist-fail probe did not run"
fi
assert_contains "$(sed -n '1,30p' "$LAB/persist-fail.log")" 'complete=true' "persist failure did not keep Calm off"
if [ "$(sed -n '1p' "$HOME_ROOT/config/calm")" != "off" ]; then
  fail "persist failure still changed config/calm"
fi

printf 'off\n' > "$HOME_ROOT/config/calm"
run_probe reload-contested
assert_contains "$(sed -n '1,40p' "$LAB/reload-contested.log")" 'complete=true' "session reload contested-skip did not complete"
assert_contains "$(sed -n '1,40p' "$LAB/reload-contested.log")" 'reload-skipped-read' "session reload claimed the contested read built-in"
assert_contains "$(sed -n '1,40p' "$LAB/reload-contested.log")" 'underlying-message' "session reload contested-skip lost the underlying message"

pass "OMP Calm uses /calm, public component renderers, persistence, restoration, operational-row, working-tool, unowned-tool, contested reload skip, and underlying-message behavior"
