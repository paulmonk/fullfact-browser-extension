import type { Claim } from "@/types";

import { describe, it, expect } from "vitest";

import { normaliseWhitespace, groupClaimsByQuote, findTextInPage } from "./text-search";

describe("normaliseWhitespace", () => {
  it("collapses multiple spaces to one", () => {
    expect(normaliseWhitespace("hello   world")).toBe("hello world");
  });

  it("trims leading and trailing whitespace", () => {
    expect(normaliseWhitespace("  hi  ")).toBe("hi");
  });

  it("handles newlines and tabs", () => {
    expect(normaliseWhitespace("a\n\tb")).toBe("a b");
  });

  it("returns empty string for null", () => {
    expect(normaliseWhitespace(null as unknown as string)).toBe("");
  });

  it("returns empty string for undefined", () => {
    expect(normaliseWhitespace(undefined as unknown as string)).toBe("");
  });

  it("returns empty string for empty string", () => {
    expect(normaliseWhitespace("")).toBe("");
  });
});

describe("groupClaimsByQuote", () => {
  const makeClaim = (quotationText: string, claim: string): Claim => ({
    quotationText,
    claim,
    conclusion: "test",
    fullFactUrl: "https://fullfact.org/test",
  });

  it("groups claims sharing the same normalised quotation text", () => {
    const claims = [makeClaim("some quote", "Claim A"), makeClaim("some  quote", "Claim B")];
    const groups = groupClaimsByQuote(claims);
    expect(groups.size).toBe(1);
    const group = groups.values().next().value;
    expect(group).toBeDefined();
    expect(group?.claims).toHaveLength(2);
  });

  it("creates separate groups for different quotes", () => {
    const claims = [makeClaim("quote one", "Claim A"), makeClaim("quote two", "Claim B")];
    const groups = groupClaimsByQuote(claims);
    expect(groups.size).toBe(2);
  });

  it("skips claims with empty quotation text", () => {
    const claims = [makeClaim("", "Claim A"), makeClaim("real quote", "Claim B")];
    const groups = groupClaimsByQuote(claims);
    expect(groups.size).toBe(1);
  });

  it("returns empty map for empty claims", () => {
    expect(groupClaimsByQuote([])).toEqual(new Map());
  });
});

describe("findTextInPage", () => {
  function setPageContent(html: string) {
    document.body.innerHTML = html;
  }

  it("finds exact text in a paragraph", () => {
    setPageContent("<p>The claim is that energy bills will rise.</p>");
    const range = findTextInPage("energy bills will rise");
    expect(range).not.toBeNull();
    expect(range?.toString()).toBe("energy bills will rise");
  });

  it("finds text across whitespace variations", () => {
    setPageContent("<p>energy   bills\n  will   rise</p>");
    const range = findTextInPage("energy bills will rise");
    expect(range).not.toBeNull();
  });

  it("is case-insensitive", () => {
    setPageContent("<p>Energy Bills Will Rise</p>");
    const range = findTextInPage("energy bills will rise");
    expect(range).not.toBeNull();
  });

  it("returns null when text is not found", () => {
    setPageContent("<p>Unrelated content.</p>");
    const range = findTextInPage("energy bills");
    expect(range).toBeNull();
  });

  it("returns null for empty search text", () => {
    setPageContent("<p>Some text</p>");
    expect(findTextInPage("")).toBeNull();
  });

  it("skips text inside script tags", () => {
    setPageContent('<script>var energy = "bills";</script><p>Other text</p>');
    expect(findTextInPage("energy")).toBeNull();
  });

  it("skips text inside style tags", () => {
    setPageContent("<style>.energy { color: red; }</style><p>Other</p>");
    expect(findTextInPage("energy")).toBeNull();
  });

  it("finds text spanning multiple inline elements", () => {
    setPageContent("<p>energy <strong>bills</strong> will rise</p>");
    const range = findTextInPage("energy bills will rise");
    expect(range).not.toBeNull();
  });

  it("skips text inside noscript and template tags", () => {
    setPageContent(
      "<noscript>energy bills</noscript><template>energy bills</template><p>Other</p>",
    );
    expect(findTextInPage("energy bills")).toBeNull();
  });

  it("finds text at the very start of the page", () => {
    setPageContent("<p>energy bills will rise and more</p>");
    const range = findTextInPage("energy bills");
    expect(range).not.toBeNull();
    expect(range?.toString()).toBe("energy bills");
  });

  it("finds match where whitespace ends at match boundary", () => {
    setPageContent("<p>before  energy bills  after</p>");
    const range = findTextInPage("energy bills");
    expect(range).not.toBeNull();
    expect(range?.toString()).toBe("energy bills");
  });

  it("handles match ending in a whitespace run", () => {
    setPageContent("<p>the energy   bills    will rise</p>");
    const range = findTextInPage("energy bills will");
    expect(range).not.toBeNull();
    expect(range?.toString()).toBe("energy   bills    will");
  });
});
