import { describe, expect, it } from "vitest";
import { createDefaultState } from "../state.ts";
import { prepareTextTemplateRun, recordTextTemplateUsage, TEXT_CATALOG_HEADER } from "./runTextTemplates.ts";

const templates = [
  { id: "t001", text: "(x) is a sativa,\n(y) is more of an indica", goodFor: "comparing two vibes" },
  { id: "t002", text: "CEO of (x)", goodFor: "the master of a behavior" },
];
const nowMs = Date.parse("2026-11-22T12:00:00Z");

describe("text meme templates in a run", () => {
  it("tags a template spent inside the cooldown, in this conversation only", () => {
    const state = { ...createDefaultState(), textTemplateLastUsed: { convoA: { t001: "2026-11-21T12:00:00Z", t002: "2026-10-01T12:00:00Z" } } };
    const run = prepareTextTemplateRun({ templates, state, convoId: "convoA", nowMs });
    expect(run.usage).toEqual({ templateIds: ["t001", "t002"], spentIds: ["t001"] });
    expect(run.catalogText).toBe(
      `${TEXT_CATALOG_HEADER}\nt001 [spent] for: comparing two vibes | shape: (x) is a sativa, / (y) is more of an indica\nt002 [fresh] for: the master of a behavior | shape: CEO of (x)`,
    );
    expect(prepareTextTemplateRun({ templates, state, convoId: "convoB", nowMs }).usage.spentIds).toEqual([]);
    expect(prepareTextTemplateRun({ templates: [], state, convoId: "convoA", nowMs }).catalogText).toBeUndefined();
  });

  it("records only templates on texts that landed", () => {
    const state = createDefaultState();
    recordTextTemplateUsage(state, "convoA", [
      { action: { type: "text", text: "a", template: "t001" }, messageId: "3sent" },
      { action: { type: "text", text: "b", template: "t002" }, error: "send failed" },
      { action: { type: "text", text: "c" }, messageId: "3plain" },
    ], "2026-11-22T12:00:00Z");
    expect(state.textTemplateLastUsed).toEqual({ convoA: { t001: "2026-11-22T12:00:00Z" } });
  });
});
