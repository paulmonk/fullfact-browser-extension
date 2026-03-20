import type { FactCheck } from "@/types";

import { describe, it, expect, beforeEach } from "vitest";

import { mountBanner } from "./banner";

function makeMatch(overrides: Partial<FactCheck> = {}): FactCheck {
  return {
    sightingUrl: "https://example.com/",
    fullFactUrl: "https://fullfact.org/test",
    title: "Test Fact Check",
    authors: ["Author One", "Author Two"],
    claims: [
      {
        quotationText: "some quote",
        claim: "Test claim text",
        conclusion: "This is misleading",
        fullFactUrl: "https://fullfact.org/test",
      },
    ],
    ...overrides,
  };
}

describe("mountBanner", () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement("div");
  });

  it("renders a banner with the fact check title", () => {
    mountBanner(container, makeMatch(), false);
    const text = container.querySelector(".ff-banner-text");
    expect(text).not.toBeNull();
    expect(text?.textContent).toContain("Test Fact Check");
  });

  it("renders author names", () => {
    mountBanner(container, makeMatch(), false);
    const author = container.querySelector(".ff-banner-author");
    expect(author).not.toBeNull();
    expect(author?.textContent).toContain("Author One");
    expect(author?.textContent).toContain("Author Two");
  });

  it("omits author element when no authors", () => {
    mountBanner(container, makeMatch({ authors: [] }), false);
    expect(container.querySelector(".ff-banner-author")).toBeNull();
  });

  it("adds muted class when muted is true", () => {
    mountBanner(container, makeMatch(), true);
    const banner = container.querySelector(".ff-banner");
    expect(banner?.classList.contains("ff-banner-muted")).toBe(true);
  });

  it("does not add muted class when muted is false", () => {
    mountBanner(container, makeMatch(), false);
    const banner = container.querySelector(".ff-banner");
    expect(banner?.classList.contains("ff-banner-muted")).toBe(false);
  });

  it("renders claim cards in the panel", () => {
    mountBanner(container, makeMatch(), false);
    const items = container.querySelectorAll(".ff-banner-panel-item");
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain("Test claim text");
  });

  it("deduplicates claims with the same claim text", () => {
    const match = makeMatch({
      claims: [
        {
          quotationText: "quote a",
          claim: "Same claim",
          conclusion: "Verdict",
          fullFactUrl: "https://fullfact.org/test",
        },
        {
          quotationText: "quote b",
          claim: "Same claim",
          conclusion: "Verdict",
          fullFactUrl: "https://fullfact.org/test",
        },
      ],
    });
    mountBanner(container, match, false);
    const items = container.querySelectorAll(".ff-banner-panel-item");
    expect(items).toHaveLength(1);
  });

  it("uses per-claim fullFactUrl for panel links", () => {
    const match = makeMatch({
      claims: [
        {
          quotationText: "quote",
          claim: "Claim",
          conclusion: "Verdict",
          fullFactUrl: "https://fullfact.org/specific",
        },
      ],
    });
    mountBanner(container, match, false);
    const link = container.querySelector(".ff-banner-panel-item") as HTMLAnchorElement;
    expect(link.href).toContain("fullfact.org/specific");
  });

  it("falls back to match.fullFactUrl when claim URL is empty", () => {
    const match = makeMatch({
      claims: [
        {
          quotationText: "quote",
          claim: "Claim",
          conclusion: "Verdict",
          fullFactUrl: "",
        },
      ],
    });
    mountBanner(container, match, false);
    const link = container.querySelector(".ff-banner-panel-item") as HTMLAnchorElement;
    expect(link.href).toContain("fullfact.org/test");
  });

  it("toggles panel open on banner click", () => {
    mountBanner(container, makeMatch(), false);
    const banner = container.querySelector(".ff-banner") as HTMLElement;
    const panel = container.querySelector(".ff-banner-panel") as HTMLElement;
    banner.click();
    expect(panel.classList.contains("ff-banner-panel-open")).toBe(true);
    banner.click();
    expect(panel.classList.contains("ff-banner-panel-open")).toBe(false);
  });

  it("removes parent element when close button is clicked", () => {
    // Simulate shadow host structure: wrapper > container > banner
    const wrapper = document.createElement("div");
    document.body.appendChild(wrapper);
    wrapper.appendChild(container);
    mountBanner(container, makeMatch(), false);

    const closeBtn = container.querySelector(".ff-banner-close") as HTMLElement;
    closeBtn.click();

    expect(wrapper.parentElement).toBeNull();
  });

  it("does not toggle panel when clicking a panel item", () => {
    mountBanner(container, makeMatch(), false);
    const panel = container.querySelector(".ff-banner-panel") as HTMLElement;
    const item = container.querySelector(".ff-banner-panel-item") as HTMLElement;

    // Click the item (should not toggle panel)
    item.click();
    expect(panel.classList.contains("ff-banner-panel-open")).toBe(false);
  });

  it("renders empty panel when no claims", () => {
    mountBanner(container, makeMatch({ claims: [] }), false);
    const items = container.querySelectorAll(".ff-banner-panel-item");
    expect(items).toHaveLength(0);
  });

  it("sets role=alert on the banner", () => {
    mountBanner(container, makeMatch(), false);
    const banner = container.querySelector(".ff-banner");
    expect(banner?.getAttribute("role")).toBe("alert");
  });
});
