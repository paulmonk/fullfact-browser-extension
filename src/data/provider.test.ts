import { describe, it, expect, vi, beforeEach } from "vitest";
import { fakeBrowser } from "wxt/testing/fake-browser";

import { normaliseUrl, lookup, resetCache } from "./provider";

/** Build a fact-check entry for a given sighting URL. */
function makeEntry(sightingUrl: string, overrides: Record<string, unknown> = {}) {
  const normalised = sightingUrl.startsWith("http")
    ? new URL(sightingUrl).origin + new URL(sightingUrl).pathname
    : sightingUrl;
  return {
    sightingUrl: normalised,
    fullFactUrl: "https://fullfact.org/test",
    title: "Test Article",
    authors: ["Author"],
    claims: [
      {
        quotationText: "quoted text",
        claim: "Test claim",
        conclusion: "Misleading",
        fullFactUrl: "https://fullfact.org/test",
      },
    ],
    ...overrides,
  };
}

function mockFetch(data: unknown): void {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(data), { status: 200 }),
  );
}

describe("normaliseUrl", () => {
  it("strips query params and fragments", () => {
    expect(normaliseUrl("https://bbc.co.uk/news/article?id=1#top")).toBe(
      "https://bbc.co.uk/news/article",
    );
  });

  it("lowercases scheme and host", () => {
    expect(normaliseUrl("HTTPS://BBC.CO.UK/News")).toBe("https://bbc.co.uk/News");
  });

  it("preserves path case", () => {
    expect(normaliseUrl("https://example.com/CamelCase")).toBe("https://example.com/CamelCase");
  });

  it("returns raw string and warns on invalid URL", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(normaliseUrl("not-a-url")).toBe("not-a-url");
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("lookup", () => {
  beforeEach(() => {
    fakeBrowser.reset();
    resetCache();
    vi.restoreAllMocks();
  });

  it("returns a matching entry", async () => {
    mockFetch([makeEntry("https://bbc.co.uk/news/article")]);

    const result = await lookup("https://bbc.co.uk/news/article?ref=123");
    expect(result).not.toBeNull();
    expect(result?.title).toBe("Test Article");
    expect(result?.claims).toHaveLength(1);
    expect(result?.claims[0]?.claim).toBe("Test claim");
    expect(result?.claims[0]?.quotationText).toBe("quoted text");
    expect(result?.claims[0]?.fullFactUrl).toBe("https://fullfact.org/test");
  });

  it("returns entry with multiple claims", async () => {
    mockFetch([
      makeEntry("https://example.com/page", {
        claims: [
          {
            quotationText: "quote a",
            claim: "Claim A",
            conclusion: "True",
            fullFactUrl: "https://fullfact.org/test",
          },
          {
            quotationText: "quote b",
            claim: "Claim B",
            conclusion: "False",
            fullFactUrl: "https://fullfact.org/test",
          },
        ],
      }),
    ]);

    const result = await lookup("https://example.com/page");
    expect(result).not.toBeNull();
    expect(result?.claims).toHaveLength(2);
  });

  it("does not cache empty results, allowing retry on next lookup", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    const first = await lookup("https://example.com/page");
    expect(first).toBeNull();

    fetchSpy.mockResolvedValueOnce(
      new Response(JSON.stringify([makeEntry("https://example.com/page")]), { status: 200 }),
    );
    const second = await lookup("https://example.com/page");
    expect(second).not.toBeNull();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("returns null when no match found", async () => {
    mockFetch([makeEntry("https://other.com/page")]);

    const result = await lookup("https://example.com/no-match");
    expect(result).toBeNull();
  });

  it("throws on fetch failure", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network"));

    await expect(lookup("https://example.com")).rejects.toThrow("network");
  });

  it("throws on non-OK response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("Not Found", { status: 404 }));

    await expect(lookup("https://example.com")).rejects.toThrow("status 404");
  });

  it("throws on malformed JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("not json", { status: 200 }));

    await expect(lookup("https://example.com")).rejects.toThrow();
  });

  it("throws when data is not an array", async () => {
    mockFetch({ not: "an array" });

    await expect(lookup("https://example.com")).rejects.toThrow("not an array");
  });

  it("uses cached data on second lookup", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(JSON.stringify([makeEntry("https://example.com/page")]), { status: 200 }),
      );

    await lookup("https://example.com/page");
    await lookup("https://example.com/page");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });
});
