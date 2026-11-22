// Plan check rule for text memes: a `text` action's `template` must be a real, fresh template id.
// A text with no `template` is not checked here. See runs/runTextTemplates.ts for the cooldown.
import type { PostPlan } from "../tools/post.ts";
import type { PlanCheckContext } from "./planRules.ts";

export function checkTextTemplates(plan: PostPlan, context: PlanCheckContext): string[] {
  const usage = context.textTemplateUsage;
  const idsInThisPlan = new Set<string>();
  const errors: string[] = [];
  plan.actions.forEach((action, index) => {
    if (action.type !== "text" || !action.template) return;
    const label = `action ${index + 1} (text)`;
    if (!usage || !usage.templateIds.includes(action.template)) {
      errors.push(`${label}: template "${action.template}" is not in the text meme templates. copy an id exactly (like "t594"), or leave \`template\` out if this is not a text meme.`);
    } else if (usage.spentIds.includes(action.template) || idsInThisPlan.has(action.template)) {
      errors.push(`${label}: template "${action.template}" is \`spent\`: you used it in this chat lately. pick a \`fresh\` template, or drop this action.`);
    }
    idsInThisPlan.add(action.template);
  });
  const hasTextMeme = plan.actions.some((action) => action.type === "text" && action.template);
  if (context.requireTextTemplate && plan.actions.length > 0 && !hasTextMeme) {
    errors.push("this tick is for a text meme: include one `text` action with a `template` id, or skip with actions: [].");
  }
  return errors;
}
