import type { FactCheck } from "@/types";

import { describe, it, expect, vi, beforeEach } from "vitest";

import { highlightClaims, observeDynamicContent } from "./highlight";

function makeMatch(overrides: Partial<FactCheck> = {}): FactCheck {
  return {
    sightingUrl: "https://example.com/",
    fullFactUrl: "https://fullfact.org/test",
    title: "Test Fact Check",
    authors: ["Author"],
    claims: [
      {
        quotationText: "energy bills will rise",
        claim: "Bills will rise by 50%",
        conclusion: "This is misleading",
        fullFactUrl: "https://fullfact.org/test",
      },
    ],
    ...overrides,
  };
}

function mockCtx() {
  const cleanups: Array<() => void> = [];
  return {
    onInvalidated: (cb: () => void) => {
      cleanups.push(cb);
    },
    invalidate: () => {
      for (const cb of cleanups) {
        cb();
      }
    },
    setTimeout: globalThis.setTimeout.bind(globalThis) as unknown as (
      handler: () => void,
      timeout?: number,
    ) => number,
  };
}

describe("highlightClaims", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.head.innerHTML = "";
  });

  it("highlights matching text and returns state", () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    const result = highlightClaims(makeMatch());

    expect(result.highlightedQuotes.size).toBe(1);
    expect(result.totalQuotes).toBe(1);
    expect(document.querySelector(".ff-highlight")).not.toBeNull();
  });

  it("returns no highlights when text not found", () => {
    document.body.innerHTML = "<p>Unrelated content here.</p>";
    const result = highlightClaims(makeMatch());

    expect(result.highlightedQuotes.size).toBe(0);
  });

  it("handles surroundContents failure gracefully", () => {
    document.body.innerHTML = "<p>energy <strong>bills will</strong> rise</p>";
    const result = highlightClaims(makeMatch());
    expect(result.totalQuotes).toBe(1);
  });

  it("injects highlight CSS into the page head", () => {
    document.body.innerHTML = "<p>energy bills will rise</p>";
    highlightClaims(makeMatch());

    const link = document.head.querySelector('link[href*="highlight"]');
    expect(link).not.toBeNull();
  });

  it("does not inject highlight CSS twice", () => {
    document.body.innerHTML = "<p>energy bills will rise</p>";
    highlightClaims(makeMatch());
    highlightClaims(makeMatch());

    const links = document.head.querySelectorAll('link[href*="highlight"]');
    expect(links).toHaveLength(1);
  });

  it("creates tooltip card with claim and verdict", () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch());

    const card = document.querySelector(".ff-tooltip-card");
    expect(card).not.toBeNull();
    expect(card?.querySelector(".ff-tooltip-claim-text")?.textContent).toBe(
      "Bills will rise by 50%",
    );
    expect(card?.querySelector(".ff-tooltip-conclusion-text")?.textContent).toBe(
      "This is misleading",
    );
  });

  it("creates tooltip card with author", () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch());

    const author = document.querySelector(".ff-tooltip-author");
    expect(author).not.toBeNull();
    expect(author?.textContent).toContain("Author");
  });

  it("omits author in tooltip when no authors", () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch({ authors: [] }));

    expect(document.querySelector(".ff-tooltip-author")).toBeNull();
  });

  it("creates tooltip with link to Full Fact article", () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch());

    const link = document.querySelector(".ff-tooltip-link") as HTMLAnchorElement;
    expect(link).not.toBeNull();
    expect(link.href).toContain("fullfact.org/test");
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
  });

  it("shows tooltip on mouseenter and hides on mouseleave", async () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch());

    const highlight = document.querySelector(".ff-highlight") as HTMLElement;
    const card = document.querySelector(".ff-tooltip-card") as HTMLElement;

    highlight.dispatchEvent(new Event("mouseenter"));
    expect(card.classList.contains("ff-tooltip-visible")).toBe(true);

    highlight.dispatchEvent(new Event("mouseleave"));
    await new Promise((r) => setTimeout(r, 250));
    expect(card.classList.contains("ff-tooltip-visible")).toBe(false);
  });

  it("keeps tooltip visible when mouse enters the card", async () => {
    document.body.innerHTML = "<p>The energy bills will rise next year.</p>";
    highlightClaims(makeMatch());

    const highlight = document.querySelector(".ff-highlight") as HTMLElement;
    const card = document.querySelector(".ff-tooltip-card") as HTMLElement;

    highlight.dispatchEvent(new Event("mouseenter"));
    expect(card.classList.contains("ff-tooltip-visible")).toBe(true);

    highlight.dispatchEvent(new Event("mouseleave"));
    card.dispatchEvent(new Event("mouseenter"));
    await new Promise((r) => setTimeout(r, 250));
    expect(card.classList.contains("ff-tooltip-visible")).toBe(true);
  });

  it("handles multiple claims with different quotes", () => {
    document.body.innerHTML = "<p>energy bills will rise and taxes will increase</p>";
    const match = makeMatch({
      claims: [
        {
          quotationText: "energy bills will rise",
          claim: "Claim 1",
          conclusion: "Verdict 1",
          fullFactUrl: "https://fullfact.org/test",
        },
        {
          quotationText: "taxes will increase",
          claim: "Claim 2",
          conclusion: "Verdict 2",
          fullFactUrl: "https://fullfact.org/test",
        },
      ],
    });

    const result = highlightClaims(match);
    expect(result.highlightedQuotes.size).toBe(2);
    expect(result.totalQuotes).toBe(2);
    expect(document.querySelectorAll(".ff-highlight")).toHaveLength(2);
  });

  it("warns and continues when a highlight fails", () => {
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    document.body.innerHTML = "<p>energy bills will rise</p>";

    const origSurround = Range.prototype.surroundContents;
    const origExtract = Range.prototype.extractContents;
    Range.prototype.surroundContents = () => {
      throw new DOMException("test error");
    };
    Range.prototype.extractContents = () => {
      throw new DOMException("also fails");
    };

    try {
      const result = highlightClaims(makeMatch());
      expect(spy).toHaveBeenCalled();
      expect(result.totalQuotes).toBe(1);
    } finally {
      Range.prototype.surroundContents = origSurround;
      Range.prototype.extractContents = origExtract;
      spy.mockRestore();
    }
  });

  it("re-throws non-DOMException errors from surroundContents", () => {
    document.body.innerHTML = "<p>energy bills will rise</p>";
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const origSurround = Range.prototype.surroundContents;
    Range.prototype.surroundContents = () => {
      throw new TypeError("unexpected error");
    };

    try {
      const result = highlightClaims(makeMatch());
      // The TypeError propagates up to the outer catch in highlightClaims
      expect(spy).toHaveBeenCalled();
      expect(result.totalQuotes).toBe(1);
    } finally {
      Range.prototype.surroundContents = origSurround;
      spy.mockRestore();
    }
  });
});

describe("observeDynamicContent", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    document.head.innerHTML = "";
  });

  it("highlights text added after initial scan", async () => {
    document.body.innerHTML = "<p>Nothing here yet.</p>";
    const match = makeMatch();
    const ctx = mockCtx();

    const { highlightedQuotes, totalQuotes } = highlightClaims(match);
    expect(highlightedQuotes.size).toBe(0);

    observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);

    const p = document.createElement("p");
    p.textContent = "The energy bills will rise soon.";
    document.body.appendChild(p);

    await new Promise((r) => setTimeout(r, 700));
    expect(highlightedQuotes.size).toBe(1);
  });

  it("disconnects observer when all quotes are found", async () => {
    document.body.innerHTML = "<p>Nothing here yet.</p>";
    const match = makeMatch();
    const ctx = mockCtx();

    const { highlightedQuotes, totalQuotes } = highlightClaims(match);
    observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);

    const p = document.createElement("p");
    p.textContent = "energy bills will rise";
    document.body.appendChild(p);

    await new Promise((r) => setTimeout(r, 700));
    expect(highlightedQuotes.size).toBe(1);

    const p2 = document.createElement("p");
    p2.textContent = "more content";
    document.body.appendChild(p2);

    await new Promise((r) => setTimeout(r, 700));
    expect(highlightedQuotes.size).toBe(1);
  });

  it("handles observer mutation with no matching text", async () => {
    document.body.innerHTML = "<p>Nothing here.</p>";
    const match = makeMatch();
    const ctx = mockCtx();

    const { highlightedQuotes, totalQuotes } = highlightClaims(match);
    observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);

    const p = document.createElement("p");
    p.textContent = "completely unrelated text";
    document.body.appendChild(p);

    await new Promise((r) => setTimeout(r, 700));
    expect(highlightedQuotes.size).toBe(0);
  });

  it("skips already-highlighted quotes in observer callback", async () => {
    document.body.innerHTML = "<p>energy bills will rise</p>";
    const match = makeMatch();
    const ctx = mockCtx();

    const { highlightedQuotes, totalQuotes } = highlightClaims(match);
    expect(highlightedQuotes.size).toBe(1);

    observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);

    const p = document.createElement("p");
    p.textContent = "unrelated content";
    document.body.appendChild(p);

    await new Promise((r) => setTimeout(r, 700));
    expect(highlightedQuotes.size).toBe(1);
  });

  it("disconnects observer on context invalidation", () => {
    document.body.innerHTML = "<p>Nothing here.</p>";
    const match = makeMatch();
    const ctx = mockCtx();
    const { highlightedQuotes, totalQuotes } = highlightClaims(match);

    observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);

    ctx.invalidate();

    const p = document.createElement("p");
    p.textContent = "energy bills will rise";
    document.body.appendChild(p);

    expect(highlightedQuotes.size).toBe(0);
  });
});
