import { describe, expect, it } from "vitest";
import { validatePlan } from "./validatePlan.ts";
import { makeContext, planOf, text } from "./validatePlanTestHelpers.ts";

const textMeme = (body: string, template: string) => ({ ...text(body), template });
const context = () => makeContext({ textTemplateUsage: { templateIds: ["t001", "t002"], spentIds: ["t002"] } });

describe("validatePlan: text meme templates", () => {
  it("passes a fresh template, and a text with no template", () => {
    expect(validatePlan(planOf(textMeme("soup is a sativa", "t001"), text("lol")), context()).ok).toBe(true);
  });

  it("rejects an unknown template, a spent one, and the same one twice in a plan", () => {
    const result = validatePlan(planOf(textMeme("a", "t999"), textMeme("b", "t002"), textMeme("c", "t001"), textMeme("d", "t001")), context());
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('action 1 (text): template "t999" is not in the text meme templates');
    expect(result.error).toContain('action 2 (text): template "t002" is `spent`');
    expect(result.error).not.toContain("action 3");
    expect(result.error).toContain('action 4 (text): template "t001" is `spent`');
  });

  it("a text meme tick needs a text meme, or a skip", () => {
    const required = () => ({ ...context(), requireTextTemplate: true });
    expect(validatePlan(planOf(text("lol")), required()).ok).toBe(false);
    expect(validatePlan(planOf(), required()).ok).toBe(true);
    expect(validatePlan(planOf(textMeme("soup is a sativa", "t001")), required()).ok).toBe(true);
  });

  it("rejects any template when the run has no templates", () => {
    expect(validatePlan(planOf(textMeme("a", "t001")), makeContext()).ok).toBe(false);
  });
});
