import { describe, expect, it, vi } from "vitest";
import { createWebSearchTool, webSearchToolDefinition } from "./webSearch.ts";

function fakeFetch(results: any[], status = 200) {
  return vi.fn(async (_url: string, _init: any) => ({ ok: status === 200, status, json: async () => ({ web: { results } }) })) as any;
}

describe("web_search", () => {
  it("is the tool the prompt describes: query required", () => {
    expect(webSearchToolDefinition.function.name).toBe("web_search");
    expect(webSearchToolDefinition.function.parameters.required).toEqual(["query"]);
  });

  it("sends only the query, with the key in a header, and formats title, site, snippet and url", async () => {
    const fetchFunction = fakeFetch([
      { title: "Riemann <strong>proof</strong>", url: "https://example.com/a", meta_url: { hostname: "example.com" }, age: "2 days ago", description: "a &quot;big&quot; <strong>claim</strong>" },
      { title: "No snippet", url: "https://news.example.org/b" },
    ]);
    const result = await createWebSearchTool({ fetchFunction, apiKey: "test-key" }).run({ query: " riemann proof " });
    const [url, init] = fetchFunction.mock.calls[0];
    expect(url).toBe("https://api.search.brave.com/res/v1/web/search?q=riemann+proof&count=5");
    expect(init.headers["X-Subscription-Token"]).toBe("test-key");
    expect(result.resultText).toBe(
      [
        '2 web results for "riemann proof":',
        "1. Riemann proof · example.com · 2 days ago",
        '   a "big" claim',
        "   https://example.com/a",
        "2. No snippet · news.example.org",
        "   (no snippet)",
        "   https://news.example.org/b",
      ].join("\n"),
    );
  });

  it("says so when nothing comes back, and throws on an HTTP error or an empty query", async () => {
    const tool = createWebSearchTool({ fetchFunction: fakeFetch([]), apiKey: "k" });
    expect((await tool.run({ query: "zzz" })).resultText).toBe('no web results for "zzz".');
    await expect(createWebSearchTool({ fetchFunction: fakeFetch([], 429), apiKey: "k" }).run({ query: "x" })).rejects.toThrow("HTTP 429");
    await expect(tool.run({ query: "  " })).rejects.toThrow("non-empty");
  });
});
