import {
  getMarkdownTheme,
  type ExtensionAPI,
  UserMessageComponent,
} from "@earendil-works/pi-coding-agent";
import {
  calmPresentationHidesForState,
  calmTranscriptClassIsVisible as policyCalmTranscriptClassIsVisible,
  FIRSTMATE_CALM_PRESENTATION_EVENT,
  FIRSTMATE_SYNTHETIC_KINDS,
  FIRSTMATE_SYNTHETIC_PRESENTATION_TYPE,
  type CalmPresentationState,
  type CalmTranscriptClass,
  type FirstmateSyntheticKind,
  type FirstmateSyntheticPresentation,
} from "./fm-calm-policy.ts";

export {
  calmPresentationHidesForState,
  CALM_TRANSCRIPT_CLASSES,
  FIRSTMATE_CALM_PRESENTATION_EVENT,
  FIRSTMATE_SYNTHETIC_KINDS,
  FIRSTMATE_SYNTHETIC_PRESENTATION_TYPE,
  type CalmPresentationState,
  type CalmTranscriptClass,
  type FirstmateSyntheticKind,
  type FirstmateSyntheticPresentation,
} from "./fm-calm-policy.ts";

let calm = false;
let stockExportRendering = false;

export function calmTranscriptClassIsVisible(itemClass: CalmTranscriptClass): boolean {
  return policyCalmTranscriptClassIsVisible(itemClass);
}

export function setCalmPresentation(active: boolean): void {
  calm = active;
}

export function setCalmStockExportRendering(active: boolean): void {
  stockExportRendering = active;
}

export function calmPresentationIsActive(): boolean {
  return calm;
}

export function calmPresentationHides(itemClass: CalmTranscriptClass): boolean {
  return calmPresentationHidesForState(calm, stockExportRendering, itemClass);
}

export function registerFirstmateSyntheticPresentation(pi: ExtensionAPI): void {
  pi.registerEntryRenderer<FirstmateSyntheticPresentation>(
    FIRSTMATE_SYNTHETIC_PRESENTATION_TYPE,
    (entry) => {
      if (calmPresentationHides("synthetic-user")) return undefined;
      const data = entry.data;
      if (!data || typeof data.content !== "string") return undefined;
      return new UserMessageComponent(data.content, getMarkdownTheme());
    },
  );
}
