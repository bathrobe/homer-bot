// web_fetch: the readable text of one public web page (read-only). One GET, plus up to 3 redirects,
// each checked to be a public address. Only the URL leaves the process. See spec.md > Lookup tools.
import type { LookupTool } from "../llm/toolLoop.ts";
import { decodeEntities, isPublicWebUrl, type FetchLike } from "./linkPreview.ts";

const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;
const MAX_PAGE_CHARACTERS = 1_000_000;
export const MAX_TEXT_CHARACTERS = 4000;

export const webFetchToolDefinition = {
  type: "function",
  function: {
    name: "web_fetch",
    description:
      "read one public web page (read-only): its title and up to 4000 characters of its text. " +
      "use it on a url from web_search or one someone posted, when the snippet isn't enough. " +
      "the url leaves the chat: never put a member's name, handle, or anything they said in it.",
    parameters: {
      type: "object",
      properties: { url: { type: "string", description: "a full http(s) url" } },
      required: ["url"],
    },
  },
};

// Drops scripts, styles and page chrome, then tags; keeps paragraph breaks as single spaces.
export function readableText(html: string): { title: string; text: string } {
  const title = decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const body = html
    .replace(/<(head|script|style|noscript|svg|nav|header|footer|aside|form)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, " "); // a tag, even with ">" inside a quoted attribute
  return { title, text: decodeEntities(body).replace(/\s+/g, " ").trim() };
}

// Follows redirects by hand so every hop is checked, not just the first address.
async function fetchPublicPage(url: string, fetchPage: FetchLike): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isPublicWebUrl(currentUrl)) throw new Error("that is not a public web address");
    const response: any = await fetchPage(currentUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": "Mozilla/5.0 (compatible; homer-web-fetch)", accept: "text/html,text/plain" },
    });
    const location = response.headers?.get?.("location");
    if (response.status >= 300 && response.status < 400 && location) { currentUrl = new URL(location, currentUrl).href; continue; }
    if (!response.ok) throw new Error(`the site answered ${response.status}`);
    return { finalUrl: currentUrl, html: (await response.text()).slice(0, MAX_PAGE_CHARACTERS) };
  }
  throw new Error("too many redirects");
}

export function formatWebFetchResult(url: string, page: { title: string; text: string }): string {
  if (!page.text) return `${url} has no readable text (it may need scripts to load).`;
  const text = page.text.length > MAX_TEXT_CHARACTERS ? `${page.text.slice(0, MAX_TEXT_CHARACTERS - 1)}…` : page.text;
  return `page: ${page.title || "(untitled)"}\n${url}\n\n${text}`;
}

export function createWebFetchTool(options: { fetchPage?: FetchLike } = {}): LookupTool {
  async function run(parsedArguments: any) {
    const url = typeof parsedArguments?.url === "string" ? parsedArguments.url.trim() : "";
    if (!url) throw new Error("url must be a non-empty string");
    const { finalUrl, html } = await fetchPublicPage(url, options.fetchPage ?? (fetch as any));
    return { resultText: formatWebFetchResult(finalUrl, readableText(html)) };
  }
  return { definition: webFetchToolDefinition, run };
}
