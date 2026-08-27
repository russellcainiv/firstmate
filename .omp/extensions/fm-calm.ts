// Firstmate Calm presentation adapter for Oh My Pi.
// Presentation state is home-local and never changes the session or model context.
// The shared policy and animation live under .pi/extensions/lib; this file owns only
// the OMP renderer seams and the preference command.
import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI, ExtensionUIContext } from "@oh-my-pi/pi-coding-agent";
import * as OmpCodingAgent from "@oh-my-pi/pi-coding-agent";
import { Container } from "@oh-my-pi/pi-tui";
import {
  calmPresentationHidesForState,
  FIRSTMATE_SYNTHETIC_PRESENTATION_TYPE,
} from "../../.pi/extensions/lib/fm-calm-policy.ts";
import { classifyFirstmateCurrentOperationalText } from "../../.pi/extensions/lib/fm-operational-input.ts";
import {
  createCalmWorkingShipAnimation,
  createCalmWorkingShipWidget,
  type CalmWorkingShipAnimation,
} from "../../.pi/extensions/lib/fm-calm-working-ship.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const configDirectory =
  process.env.FM_CONFIG_OVERRIDE ||
  resolve(process.env.FM_HOME || process.env.FM_ROOT_OVERRIDE || root, "config");
const calmPreferencePath = resolve(configDirectory, "calm");

type CalmState = { active: boolean };
const calmState: CalmState = { active: false };

function loadCalmPreference(): boolean {
  try {
    const value = readFileSync(calmPreferencePath, "utf8").trim();
    return value === "on" || value === "max";
  } catch {
    return false;
  }
}

function persistCalmPreference(active: boolean): void {
  mkdirSync(dirname(calmPreferencePath), { recursive: true });
  const temporaryPath = `${calmPreferencePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporaryPath, active ? "on\n" : "off\n", {
      encoding: "utf8",
      flag: "wx",
      mode: 0o600,
    });
    renameSync(temporaryPath, calmPreferencePath);
  } finally {
    rmSync(temporaryPath, { force: true });
  }
}

function installCalmAdapter<T>(name: string, install: () => T): T | undefined {
  try {
    return install();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`Firstmate Calm: OMP ${name} presentation adapter unavailable, skipping. ${reason}`);
    return undefined;
  }
}

type OmpUi = ExtensionUIContext & {
  requestRender?: () => void;
};

type OmpRenderable = {
  render(width: number): string[];
  invalidate(): void;
  dispose(): void;
};

type OmpLoadingAnimation = OmpRenderable & {
  stop(): void;
  setMessage(message: string): void;
};

type OmpStatusContainer = {
  disposeChildren(): void;
  addChild(child: OmpRenderable): void;
};

type OmpInteractiveMode = {
  ui: OmpUi;
  statusContainer: OmpStatusContainer;
  loadingAnimation?: OmpLoadingAnimation;
};

type InteractiveModePrototype = {
  ensureLoadingAnimation?: (this: OmpInteractiveMode) => void;
};

type WorkingPatch = {
  isActive: () => boolean;
  running: boolean;
  mode?: OmpInteractiveMode;
  animation: CalmWorkingShipAnimation;
  calmLoadingAnimation?: OmpLoadingAnimation;
  apply(): void;
  reset(): void;
};

const WORKING_PATCH = Symbol.for("firstmate:calm-working-renderer:omp-18");

function installCalmWorkingRenderer(isActive: () => boolean): WorkingPatch {
  const registry = globalThis as typeof globalThis & {
    [WORKING_PATCH]?: WorkingPatch;
  };
  const installed = registry[WORKING_PATCH];
  if (installed) {
    installed.isActive = isActive;
    return installed;
  }

  const InteractiveMode = OmpCodingAgent.InteractiveMode;
  if (typeof InteractiveMode !== "function") {
    throw new Error("requires OMP InteractiveMode");
  }
  const prototype = InteractiveMode.prototype as unknown as InteractiveModePrototype;
  const originalEnsureLoadingAnimation = prototype.ensureLoadingAnimation;
  if (typeof originalEnsureLoadingAnimation !== "function") {
    throw new Error("requires OMP InteractiveMode.ensureLoadingAnimation");
  }

  const patch: WorkingPatch = {
    isActive,
    running: false,
    animation: createCalmWorkingShipAnimation(),
    apply(): void {
      const mode = patch.mode;
      if (!mode) return;
      const shouldShowShip = patch.running && patch.isActive();
      const current = mode.loadingAnimation;
      const isCalmAnimation = current === patch.calmLoadingAnimation;

      if (shouldShowShip) {
        if (isCalmAnimation) return;
        current?.stop();
        mode.statusContainer.disposeChildren();
        const widget = createCalmWorkingShipWidget(
          {
            requestRender: () => mode.ui.requestRender?.(),
          },
          patch.animation,
        );
        const calmLoadingAnimation: OmpLoadingAnimation = {
          ...widget,
          stop: widget.dispose,
          setMessage: () => {},
        };
        patch.calmLoadingAnimation = calmLoadingAnimation;
        mode.loadingAnimation = calmLoadingAnimation;
        mode.statusContainer.addChild(calmLoadingAnimation);
        mode.ui.requestRender?.();
        return;
      }

      if (!isCalmAnimation) return;
      current.stop();
      mode.loadingAnimation = undefined;
      mode.statusContainer.disposeChildren();
      if (patch.running) {
        originalEnsureLoadingAnimation.call(mode);
      }
      mode.ui.requestRender?.();
    },
    reset(): void {
      patch.animation.reset();
      patch.calmLoadingAnimation = undefined;
    },
  };

  prototype.ensureLoadingAnimation = function (): void {
    originalEnsureLoadingAnimation.call(this);
    patch.mode = this;
    patch.apply();
  };
  registry[WORKING_PATCH] = patch;
  return patch;
}

type AssistantMessage = {
  stopReason?: string;
  content: Array<{ type: string }>;
};

type AssistantComponentLike = {
  hideThinkingBlock?: boolean;
};

type AssistantComponentState = {
  component: AssistantComponentLike;
  message?: AssistantMessage;
  options?: unknown;
  appliedKey?: string;
};

type AssistantPatch = {
  isActive: () => boolean;
  refresh(): void;
};

const ASSISTANT_PATCH = Symbol.for("firstmate:calm-assistant-renderer:omp-18");

function isMidTurnAssistantMessage(message: AssistantMessage): boolean {
  if (message.stopReason === "toolUse") return true;
  return (
    message.stopReason === "length" &&
    message.content.some((block) => block.type === "toolCall")
  );
}

function presentationKey(component: AssistantComponentLike, active: boolean): string {
  return `${active ? "on" : "off"}:${component.hideThinkingBlock === true ? "collapsed" : "expanded"}`;
}

function presentAssistantMessage(
  component: AssistantComponentLike,
  message: AssistantMessage,
  active: boolean,
): AssistantMessage {
  const hideThinking =
    calmPresentationHidesForState(active, false, "assistant-thinking") &&
    component.hideThinkingBlock === true;
  const hideWorkingNote =
    calmPresentationHidesForState(active, false, "assistant-working-note") &&
    isMidTurnAssistantMessage(message);
  if (!hideThinking && !hideWorkingNote) return message;
  return {
    ...message,
    content: message.content.filter(
      (block) =>
        !(hideThinking && block.type === "thinking") &&
        !(hideWorkingNote && block.type === "text"),
    ),
  };
}

function installCalmAssistantRenderer(isActive: () => boolean): AssistantPatch {
  const registry = globalThis as typeof globalThis & {
    [ASSISTANT_PATCH]?: AssistantPatch;
  };
  const installed = registry[ASSISTANT_PATCH];
  if (installed) {
    installed.isActive = isActive;
    return installed;
  }

  const AssistantMessageComponent = OmpCodingAgent.AssistantMessageComponent;
  if (typeof AssistantMessageComponent !== "function") {
    throw new Error("requires OMP AssistantMessageComponent");
  }
  const prototype = AssistantMessageComponent.prototype as unknown as {
    updateContent?: (message: AssistantMessage, options?: unknown) => void;
    render?: (width: number) => string[];
  };
  const originalUpdateContent = prototype.updateContent;
  const originalRender = prototype.render;
  if (typeof originalUpdateContent !== "function") {
    throw new Error("requires OMP AssistantMessageComponent.updateContent");
  }
  if (typeof originalRender !== "function") {
    throw new Error("requires OMP AssistantMessageComponent.render");
  }

  const states: AssistantComponentState[] = [];
  const patch: AssistantPatch = {
    isActive,
    refresh(): void {
      for (const entry of states) {
        if (!entry.message) continue;
        const key = presentationKey(entry.component, patch.isActive());
        if (entry.appliedKey === key) continue;
        entry.appliedKey = key;
        originalUpdateContent.call(
          entry.component,
          presentAssistantMessage(entry.component, entry.message, patch.isActive()),
          entry.options,
        );
      }
    },
  };

  prototype.updateContent = function (
    message: AssistantMessage,
    options?: unknown,
  ): void {
    const component = this as unknown as AssistantComponentLike;
    let entry = states.find((candidate) => candidate.component === component);
    if (!entry) {
      entry = { component };
      states.push(entry);
    }
    entry.message = message;
    entry.options = options;
    entry.appliedKey = presentationKey(component, patch.isActive());
    originalUpdateContent.call(
      component,
      presentAssistantMessage(component, message, patch.isActive()),
      options,
    );
  };
  prototype.render = function (width: number): string[] {
    patch.refresh();
    return originalRender.call(this, width);
  };
  registry[ASSISTANT_PATCH] = patch;
  return patch;
}

type UserPatch = {
  isActive: () => boolean;
  isOperational: (text: string) => boolean;
};

const USER_PATCH = Symbol.for("firstmate:calm-operational-user-renderer:omp-18");
const LEGACY_CALM_OPERATIONAL_PREFIX = "\u2063Supervisor escalate (";

function stripTerminalDecorations(value: string): string {
  return value
    .replace(/\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g, "")
    .replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, "");
}

function installCalmOperationalUserRenderer(isActive: () => boolean): UserPatch {
  const registry = globalThis as typeof globalThis & {
    [USER_PATCH]?: UserPatch;
  };
  const installed = registry[USER_PATCH];
  if (installed) {
    installed.isActive = isActive;
    return installed;
  }

  const UserMessageComponent = OmpCodingAgent.UserMessageComponent;
  if (typeof UserMessageComponent !== "function") {
    throw new Error("requires OMP UserMessageComponent");
  }
  const prototype = UserMessageComponent.prototype as unknown as {
    render?: (width: number) => string[];
  };
  const originalRender = prototype.render;
  if (typeof originalRender !== "function") {
    throw new Error("requires OMP UserMessageComponent.render");
  }

  const patch: UserPatch = {
    isActive,
    isOperational: (text) => {
      const normalized = stripTerminalDecorations(text).trimStart();
      return (
        classifyFirstmateCurrentOperationalText(normalized) !== undefined ||
        normalized.startsWith(LEGACY_CALM_OPERATIONAL_PREFIX)
      );
    },
  };
  prototype.render = function (width: number): string[] {
    const lines = originalRender.call(this, width);
    if (!patch.isActive() || lines.length === 0) return lines;
    const text = stripTerminalDecorations(lines.join("\n"));
    return patch.isOperational(text) ? [] : lines;
  };
  registry[USER_PATCH] = patch;
  return patch;
}

type ToolPatch = {
  isActive: () => boolean;
};

const TOOL_PATCH = Symbol.for("firstmate:calm-tool-shell-renderer:omp-18");
const FIRSTMATE_TOOL_TITLES = [
  "read",
  "bash",
  "edit",
  "write",
  "grep",
  "find",
  "ls",
  "fm_watch_arm_omp",
  "fm_branch_outcomes",
  "arm firstmate watcher",
  "read supervision branch outcomes",
];

function renderText(lines: string[]): string {
  return stripTerminalDecorations(lines.slice(0, 3).join("\n")).toLowerCase();
}

function installCalmToolShellRenderer(isActive: () => boolean): ToolPatch {
  const registry = globalThis as typeof globalThis & {
    [TOOL_PATCH]?: ToolPatch;
  };
  const installed = registry[TOOL_PATCH];
  if (installed) {
    installed.isActive = isActive;
    return installed;
  }

  const ToolExecutionComponent = OmpCodingAgent.ToolExecutionComponent;
  if (typeof ToolExecutionComponent !== "function") {
    throw new Error("requires OMP ToolExecutionComponent");
  }
  const prototype = ToolExecutionComponent.prototype as unknown as {
    render?: (width: number) => string[];
  };
  const originalRender = prototype.render;
  if (typeof originalRender !== "function") {
    throw new Error("requires OMP ToolExecutionComponent.render");
  }
  const patch: ToolPatch = { isActive };
  prototype.render = function (width: number): string[] {
    const lines = originalRender.call(this, width);
    if (!patch.isActive() || lines.length === 0) return lines;
    const firstLines = renderText(lines);
    return FIRSTMATE_TOOL_TITLES.some((title) => firstLines.includes(title)) ? [] : lines;
  };
  registry[TOOL_PATCH] = patch;
  return patch;
}

type OmpToolDefinition = {
  name: string;
  renderCall?: (...args: unknown[]) => unknown;
  renderResult?: (...args: unknown[]) => unknown;
  [key: string]: unknown;
};

type ToolFactory = (cwd: string) => OmpToolDefinition;

function installCalmBuiltInToolDefinitions(
  omp: ExtensionAPI,
  isActive: () => boolean,
): void {
  const factories: ToolFactory[] = [
    OmpCodingAgent.createReadToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createBashToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createEditToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createWriteToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createGrepToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createFindToolDefinition as unknown as ToolFactory,
    OmpCodingAgent.createLsToolDefinition as unknown as ToolFactory,
  ];
  const cwd = (omp as unknown as { cwd?: string }).cwd || process.cwd();
  for (const factory of factories) {
    const original = factory(cwd);
    if (typeof original.renderCall !== "function" || typeof original.renderResult !== "function") {
      throw new Error(`built-in tool ${original.name} lacks OMP renderCall/renderResult slots`);
    }
    const originalRenderCall = original.renderCall;
    const originalRenderResult = original.renderResult;
    omp.registerTool({
      ...original,
      renderCall: (...args: unknown[]) =>
        isActive() ? new Container() : originalRenderCall(...args),
      renderResult: (...args: unknown[]) =>
        isActive() ? new Container() : originalRenderResult(...args),
    } as never);
  }
}

function installCalmLegacyMessageRenderer(omp: ExtensionAPI, isActive: () => boolean): void {
  omp.registerMessageRenderer(FIRSTMATE_SYNTHETIC_PRESENTATION_TYPE, (message: unknown) => {
    if (!isActive()) return undefined;
    const content = (message as { content?: unknown })?.content;
    if (typeof content !== "string") return undefined;
    return new Container();
  });
}

export default function (omp: ExtensionAPI): void {
  calmState.active = loadCalmPreference();

  const workingPatch = installCalmAdapter(
    "working-row",
    () => installCalmWorkingRenderer(() => calmState.active),
  );
  const assistantPatch = installCalmAdapter(
    "assistant-thinking",
    () => installCalmAssistantRenderer(() => calmState.active),
  );
  installCalmAdapter("operational-user-row", () => installCalmOperationalUserRenderer(() => calmState.active));
  installCalmAdapter("tool-shell", () => installCalmToolShellRenderer(() => calmState.active));
  installCalmAdapter("legacy-message", () => installCalmLegacyMessageRenderer(omp, () => calmState.active));

  const applySessionPresentation = (ui: ExtensionUIContext): void => {
    workingPatch?.apply();
    assistantPatch?.refresh();
    (ui as OmpUi).requestRender?.();
  };

  const reloadPreference = (ui: ExtensionUIContext): void => {
    calmState.active = loadCalmPreference();
    if (workingPatch) {
      workingPatch.running = false;
      workingPatch.apply();
      workingPatch.reset();
    }
    applySessionPresentation(ui);
    if (calmState.active) {
      installCalmAdapter("built-in-tool", () =>
        installCalmBuiltInToolDefinitions(omp, () => calmState.active),
      );
    }
  };

  // Register synchronously when a previous session persisted Calm on, so restored
  // tool components capture these renderer slots before OMP rebuilds the transcript.
  if (calmState.active) {
    installCalmAdapter("built-in-tool", () =>
      installCalmBuiltInToolDefinitions(omp, () => calmState.active),
    );
  }

  omp.on("session_start", (_event, context) => {
    reloadPreference(context.ui);
  });
  omp.on("session_switch", (_event, context) => {
    reloadPreference(context.ui);
  });
  omp.on("agent_start", (_event, context) => {
    if (workingPatch) {
      workingPatch.running = true;
      workingPatch.apply();
    }
    (context.ui as OmpUi).requestRender?.();
  });
  omp.on("agent_end", (_event, context) => {
    if (workingPatch) {
      workingPatch.running = false;
      workingPatch.apply();
    }
    (context.ui as OmpUi).requestRender?.();
  });
  omp.on("session_shutdown", (_event, context) => {
    if (workingPatch) {
      workingPatch.running = false;
      workingPatch.apply();
    }
    (context.ui as OmpUi).requestRender?.();
  });

  omp.registerCommand("calm", {
    description: "Toggle Firstmate's conversation-only transcript presentation.",
    handler: async (_args, context) => {
      calmState.active = !calmState.active;
      persistCalmPreference(calmState.active);
      if (calmState.active) {
        installCalmAdapter("built-in-tool", () =>
          installCalmBuiltInToolDefinitions(omp, () => calmState.active),
        );
      }
      applySessionPresentation(context.ui);
      context.ui.notify(`Firstmate Calm ${calmState.active ? "on" : "off"}.`, "info");
    },
  });
}
