import type { Claim, ClaimGroup } from "@/types";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"]);

/** Collapse whitespace runs to a single space and trim. Returns "" for falsy values. */
export function normaliseWhitespace(str: string): string {
  if (!str) {
    return "";
  }
  return str.replace(/\s+/g, " ").trim();
}

/**
 * Group claims by their normalised, lowercased quotation text.
 * Claims with whitespace-only or empty quotation text are skipped.
 */
export function groupClaimsByQuote(claims: readonly Claim[]): Map<string, ClaimGroup> {
  const builder = new Map<string, { quotationText: string; claims: Claim[] }>();
  for (const claim of claims) {
    const key = normaliseWhitespace(claim.quotationText).toLowerCase();
    if (!key) {
      continue;
    }
    const group = builder.get(key);
    if (group) {
      group.claims.push(claim);
    } else {
      builder.set(key, { quotationText: claim.quotationText, claims: [claim] });
    }
  }
  const result = new Map<string, ClaimGroup>();
  for (const [key, group] of builder) {
    result.set(key, { quotationText: group.quotationText, claims: group.claims });
  }
  return result;
}

/**
 * Search visible page text for a substring, ignoring whitespace differences.
 *
 * Concatenates all visible text nodes in document.body, normalises
 * whitespace, and does a case-insensitive search. Skips script, style,
 * noscript, template, and hidden elements. Returns a Range spanning the
 * match, or null.
 */
export function findTextInPage(searchText: string): Range | null {
  const normalised = normaliseWhitespace(searchText).toLowerCase();
  if (!normalised) {
    return null;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);

  const nodes: Text[] = [];
  const offsets: number[] = [];
  let fullText = "";

  for (;;) {
    const node = walker.nextNode() as Text | null;
    if (!node) {
      break;
    }
    const parent = node.parentElement;
    if (!parent) {
      continue;
    }
    if (SKIP_TAGS.has(parent.tagName)) {
      continue;
    }
    if (parent.offsetParent === null && parent.tagName !== "BODY" && parent.tagName !== "HTML") {
      continue;
    }
    offsets.push(fullText.length);
    nodes.push(node);
    fullText += node.textContent;
  }

  const normalisedFull = normaliseWhitespace(fullText).toLowerCase();
  const matchIndex = normalisedFull.indexOf(normalised);
  if (matchIndex === -1) {
    return null;
  }

  // Map normalised match position back to raw character offsets.
  // Walk the raw text tracking both positions: normPos advances
  // once per non-whitespace char and once per whitespace sequence
  // (mirroring how normaliseWhitespace collapses runs).
  let normPos = 0;
  let inWhitespace = false;
  let matchStartRaw = -1;
  let matchEndRaw = -1;

  for (let rawPos = 0; rawPos < fullText.length; rawPos++) {
    const ch = fullText[rawPos];
    if (ch === undefined) {
      break;
    }
    const isSpace = /\s/.test(ch);

    if (isSpace) {
      if (!inWhitespace && normPos > 0) {
        if (normPos === matchIndex) matchStartRaw = rawPos;
        normPos++;
        if (normPos === matchIndex + normalised.length) {
          matchEndRaw = rawPos;
          break;
        }
      }
      inWhitespace = true;
    } else {
      inWhitespace = false;
      if (normPos === matchIndex) matchStartRaw = rawPos;
      normPos++;
      if (normPos === matchIndex + normalised.length) {
        matchEndRaw = rawPos + 1;
        break;
      }
    }
  }

  if (matchStartRaw === -1 || matchEndRaw === -1) {
    return null;
  }

  let startNode: Text | null = null;
  let startOffset = 0;
  let endNode: Text | null = null;
  let endOffset = 0;

  for (let i = 0; i < nodes.length; i++) {
    const currentNode = nodes[i];
    const currentOffset = offsets[i];
    if (!currentNode || currentOffset === undefined) {
      continue;
    }
    const nodeStart = currentOffset;
    const nodeEnd = nodeStart + (currentNode.textContent?.length ?? 0);

    if (!startNode && matchStartRaw >= nodeStart && matchStartRaw < nodeEnd) {
      startNode = currentNode;
      startOffset = matchStartRaw - nodeStart;
    }
    if (matchEndRaw > nodeStart && matchEndRaw <= nodeEnd) {
      endNode = currentNode;
      endOffset = matchEndRaw - nodeStart;
      break;
    }
  }

  if (!startNode || !endNode) {
    return null;
  }

  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  return range;
}
