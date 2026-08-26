// Firstmate Calm presentation adapter for Oh My Pi.
// Presentation state is home-local and never changes the session or model context.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI, ExtensionUIContext, ToolDefinition } from "@oh-my-pi/pi-coding-agent";
import { createBashToolDefinition, createEditToolDefinition, createFindToolDefinition, createGrepToolDefinition, createLsToolDefinition, createReadToolDefinition, createWriteToolDefinition } from "@oh-my-pi/pi-coding-agent";
import { Container } from "@oh-my-pi/pi-tui";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const config = process.env.FM_CONFIG_OVERRIDE || resolve(process.env.FM_HOME || process.env.FM_ROOT_OVERRIDE || root, "config");
const preference = resolve(config, "calm");
const state = { active: false };
const load = (): boolean => {
  try { const value = readFileSync(preference, "utf8").trim(); return value === "on" || value === "max"; } catch { return false; }
};
const persist = (active: boolean): void => {
  mkdirSync(dirname(preference), { recursive: true });
  const temporary = `${preference}.${process.pid}.${randomUUID()}.tmp`;
  try { writeFileSync(temporary, active ? "on\n" : "off\n", { flag: "wx", mode: 0o600 }); renameSync(temporary, preference); }
  finally { rmSync(temporary, { force: true }); }
};
const hidden = (text: string): boolean => state.active && /\u2063(?:Supervisor escalate|FIRSTMATE_OP:|FIRSTMATE)/.test(text);

export default function (omp: ExtensionAPI): void {
  // OMP exposes no global arbitrary-transcript renderer. This explicit adapter uses
  // its supported custom-entry/message seams and leaves stock entries untouched.
  console.error("Firstmate Calm: OMP exposes no global transcript renderer; synthetic and arbitrary stock rows remain host-owned.");
  let running = false;
  let registered = false;
  const wrapped = [createReadToolDefinition, createBashToolDefinition, createEditToolDefinition, createWriteToolDefinition, createGrepToolDefinition, createFindToolDefinition, createLsToolDefinition].map((factory) => {
    const original = factory(process.cwd()) as ToolDefinition<any, any, any>;
    return { ...original, renderCall: (args: any, theme: any, context: any) => state.active ? new Container() : original.renderCall?.(args, theme, context), renderResult: (result: any, options: any, theme: any, context: any) => state.active ? new Container() : original.renderResult?.(result, options, theme, context) } as ToolDefinition<any, any, any>;
  });
  const register = (): void => { if (registered || !state.active) return; for (const tool of wrapped) omp.registerTool(tool); registered = true; };
  const working = (ui: ExtensionUIContext): void => {
    if (!state.active || !running) { ui.setWidget("firstmate-calm-working", undefined); return; }
    ui.setWidget("firstmate-calm-working", ["\u001b[34m~\u001b[39m\u001b[33m\\__/\u001b[39m"]);
  };
  omp.on("session_start", (_event, ctx) => { state.active = load(); registered = false; register(); running = false; working(ctx.ui); });
  omp.on("agent_start", (_event, ctx) => { running = true; working(ctx.ui); });
  omp.on("agent_settled", (_event, ctx) => { running = false; working(ctx.ui); });
  omp.on("session_shutdown", (_event, ctx) => { running = false; working(ctx.ui); });
  omp.registerCommand("calm", {
    description: "Toggle Firstmate's conversation-only transcript presentation.",
    handler: async (_args, ctx) => {
      state.active = !state.active;
      persist(state.active);
      register();
      working(ctx.ui);
      if (typeof (ctx.ui as unknown as { setHiddenThinkingLabel?: unknown }).setHiddenThinkingLabel === "function") ctx.ui.setHiddenThinkingLabel(state.active ? "" : undefined);
      ctx.ui.notify(`Firstmate Calm ${state.active ? "on" : "off"}.`, "info");
    },
  });
  void hidden;
}
