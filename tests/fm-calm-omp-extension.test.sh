#!/usr/bin/env bash
set -u
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
TMP_ROOT=$(fm_test_tmproot fm-calm-omp-extension); mkdir -p "$TMP_ROOT/home/config"
export FM_HOME="$TMP_ROOT/home" FM_ROOT_OVERRIDE="$ROOT"
node --input-type=module <<'EOF'
import { readFileSync } from "node:fs"; import { pathToFileURL } from "node:url";
const handlers=new Map(), commands=new Map(); let indicator;
const api={on(n,h){handlers.set(n,h)},registerCommand(n,c){commands.set(n,c)},registerMessageRenderer(){},registerEntryRenderer(){},registerTool(){}};
const e=await import(pathToFileURL(`${process.env.ROOT||process.env.FM_ROOT_OVERRIDE}/.omp/extensions/fm-calm.ts`).href); e.default(api);
const ui={setWidget(_k,v){indicator=v},setWorkingVisible(){},setHiddenThinkingLabel(){},setToolsExpanded(){},getToolsExpanded(){return true},notify(){}};
await handlers.get("session_start")({}, {ui}); await commands.get("calm").handler("",{ui});
if(readFileSync(`${process.env.FM_HOME}/config/calm`,"utf8")!=="on\n"||!indicator?.length) throw Error("OMP Calm activation failed");
await commands.get("calm").handler("",{ui}); if(readFileSync(`${process.env.FM_HOME}/config/calm`,"utf8")!=="off\n") throw Error("OMP Calm restoration failed");
EOF
pass "OMP Calm toggle, persistence, working presentation, and restoration"
