// web_search: the open web through the Brave Search API (read-only). One GET per call; only the
// query leaves the process. The key is BRAVE_SEARCH_API_KEY in .env. See spec.md > Lookup tools.
import { readRequiredEnv } from "../config.ts";
import type { LookupTool } from "../llm/toolLoop.ts";

const BRAVE_SEARCH_URL = "https://api.search.brave.com/res/v1/web/search";
export const MAX_WEB_RESULTS = 5;
const MAX_SNIPPET_LENGTH = 300;

export const webSearchToolDefinition = {
  type: "function",
  function: {
    name: "web_search",
    description:
      "search the web (read-only). returns up to 5 results: title, site, age, a short snippet, and the url. " +
      "for news, facts, and anything outside bluesky. to share one, put its url in a text action. " +
      "the query leaves the chat: search the topic, never a member's name, handle, or anything they said.",
    parameters: {
      type: "object",
      properties: { query: { type: "string", description: "search words for the topic" } },
      required: ["query"],
    },
  },
};

// Brave marks matches with <strong>; snippets may carry entities.
function plainText(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

export function formatWebSearchResult(query: string, results: any[]): string {
  if (results.length === 0) return `no web results for "${query}".`;
  const blocks = results.slice(0, MAX_WEB_RESULTS).map((result, index) => {
    const site = result.meta_url?.hostname ?? new URL(result.url).hostname;
    const age = result.age ? ` · ${result.age}` : "";
    const fullSnippet = plainText(result.description ?? "");
    const snippet = fullSnippet.length > MAX_SNIPPET_LENGTH ? `${fullSnippet.slice(0, MAX_SNIPPET_LENGTH - 1)}…` : fullSnippet;
    return `${index + 1}. ${plainText(result.title ?? "")} · ${site}${age}\n   ${snippet || "(no snippet)"}\n   ${result.url}`;
  });
  return `${blocks.length} web results for "${query}":\n${blocks.join("\n")}`;
}

// `fetchFunction` and `apiKey` are injectable for tests.
export function createWebSearchTool(options: { fetchFunction?: typeof fetch; apiKey?: string } = {}): LookupTool {
  async function run(parsedArguments: any) {
    const query = typeof parsedArguments?.query === "string" ? parsedArguments.query.trim() : "";
    if (!query) throw new Error("query must be a non-empty string");
    const apiKey = options.apiKey ?? readRequiredEnv("BRAVE_SEARCH_API_KEY");
    const url = `${BRAVE_SEARCH_URL}?${new URLSearchParams({ q: query, count: String(MAX_WEB_RESULTS) })}`;
    const response = await (options.fetchFunction ?? fetch)(url, {
      headers: { Accept: "application/json", "X-Subscription-Token": apiKey },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`web search failed: HTTP ${response.status}`);
    const body: any = await response.json();
    return { resultText: formatWebSearchResult(query, body.web?.results ?? []) };
  }
  return { definition: webSearchToolDefinition, run };
}
