// Text meme templates: load memes/text-catalog.yaml and render it for the prompt.
// A template is a sentence shape with slots like (x); Homer fills the slots himself.
// The file is private and may be missing (a fresh clone): then there are no templates.
import { readFile } from "node:fs/promises";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { config } from "../config.ts";

const textTemplateSchema = z.object({
  id: z.string().min(1), // the Text Meme Wall row id, e.g. "t594"
  text: z.string().min(1),
  goodFor: z.string().min(1),
});

export type TextTemplate = z.infer<typeof textTemplateSchema>;

export function parseTextCatalog(yamlText: string): TextTemplate[] {
  return z.array(textTemplateSchema).parse(parseYaml(yamlText) ?? []);
}

export async function loadTextTemplates(catalogPath: string = config.textCatalogPath): Promise<TextTemplate[]> {
  try {
    return parseTextCatalog(await readFile(catalogPath, "utf8"));
  } catch (error: any) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

// One line per template: "t594 [fresh] for: <goodFor> | shape: <text>". Line breaks in a shape show as " / ".
export function renderTextCatalogForPrompt(templates: TextTemplate[], isTemplateSpent: (id: string) => boolean): string {
  return templates
    .map((template) => `${template.id} [${isTemplateSpent(template.id) ? "spent" : "fresh"}] for: ${oneLine(template.goodFor)} | shape: ${oneLine(template.text.replace(/\n+/g, " / "))}`)
    .join("\n");
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}
