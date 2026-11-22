import { describe, expect, it, vi } from "vitest";
import { createWebFetchTool, readableText, webFetchToolDefinition } from "./webFetch.ts";

const page = (status: number, body = "", location?: string) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: (name: string) => (name === "location" ? location : null) },
  text: async () => body,
});

describe("web_fetch", () => {
  it("is the tool the prompt describes: url required", () => {
    expect(webFetchToolDefinition.function.name).toBe("web_fetch");
    expect(webFetchToolDefinition.function.parameters.required).toEqual(["url"]);
  });

  it("keeps the title and body text, drops scripts, styles and nav", () => {
    const html = "<html><head><title>A &amp; B</title><style>p{}</style></head><body><nav>menu</nav><p>hello</p><script>evil()</script><p>world&#39;s end</p></body></html>";
    expect(readableText(html)).toEqual({ title: "A & B", text: "hello world's end" });
  });

  it("follows a redirect to a public page and reports the final url", async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce(page(301, "", "/new"))
      .mockResolvedValueOnce(page(200, "<head><title>T</title></head><p>body</p>"));
    const result = await createWebFetchTool({ fetchPage }).run({ url: "https://example.com/old" });
    expect(fetchPage.mock.calls[1][0]).toBe("https://example.com/new");
    expect(result.resultText).toBe("page: T\nhttps://example.com/new\n\nbody");
  });

  it("refuses private addresses, including a redirect into one", async () => {
    const tool = createWebFetchTool({ fetchPage: vi.fn().mockResolvedValue(page(302, "", "http://localhost/admin")) });
    await expect(tool.run({ url: "https://example.com" })).rejects.toThrow("not a public web address");
    await expect(createWebFetchTool({ fetchPage: vi.fn() }).run({ url: "http://192.168.1.1" })).rejects.toThrow("not a public web address");
  });

  it("cuts long pages to 4000 characters", async () => {
    const fetchPage = vi.fn().mockResolvedValue(page(200, `<p>${"word ".repeat(2000)}</p>`));
    const { resultText } = await createWebFetchTool({ fetchPage }).run({ url: "https://example.com" });
    expect(resultText.split("\n\n")[1].length).toBe(4000);
  });
});
