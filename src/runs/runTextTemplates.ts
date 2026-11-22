// The text meme parts of a run: tag the templates for this conversation, and record the ones
// that were sent. A template is `spent` for config.textTemplateCooldownDays after Homer uses it.
import { config } from "../config.ts";
import { renderTextCatalogForPrompt, type TextTemplate } from "../memes/textCatalog.ts";
import type { SentRecord } from "../plan/executePlan.ts";
import type { HomerState } from "../state.ts";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const TEXT_CATALOG_HEADER =
  "text meme templates (one per line: `id [tag] for: <good for> | shape: <the template>`). " +
  "(x), (y) and the like are slots you fill. \" / \" in a shape is a line break: write a real new line there, never a slash. `[fresh]` = you can use it. `[spent]` = you used it here lately; rejected. " +
  "to use one, send a `text` action with `template` set to its id.";

// What the plan check needs about ONE conversation's templates.
export type TextTemplateUsage = { templateIds: string[]; spentIds: string[] };

export type TextTemplateRun = { usage: TextTemplateUsage; catalogText?: string };

export function prepareTextTemplateRun(input: { templates: TextTemplate[]; state: HomerState; convoId: string; nowMs: number }): TextTemplateRun {
  const lastUsedById = input.state.textTemplateLastUsed?.[input.convoId] ?? {};
  const cooldownMs = config.textTemplateCooldownDays * MS_PER_DAY;
  const isTemplateSpent = (id: string) => id in lastUsedById && input.nowMs - Date.parse(lastUsedById[id]) < cooldownMs;
  const templateIds = input.templates.map((template) => template.id);
  const catalogLines = renderTextCatalogForPrompt(input.templates, isTemplateSpent);
  return {
    usage: { templateIds, spentIds: templateIds.filter(isTemplateSpent) },
    catalogText: catalogLines ? `${TEXT_CATALOG_HEADER}\n${catalogLines}` : undefined,
  };
}

// Only texts that landed count.
export function recordTextTemplateUsage(state: HomerState, convoId: string, sentRecords: SentRecord[], sentAtIso: string): void {
  for (const record of sentRecords) {
    if (record.action.type !== "text" || !record.action.template || !record.messageId || record.error) continue;
    state.textTemplateLastUsed = { ...state.textTemplateLastUsed, [convoId]: { ...state.textTemplateLastUsed?.[convoId], [record.action.template]: sentAtIso } };
  }
}
