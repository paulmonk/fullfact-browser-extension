import type { FactCheck, Claim } from "@/types";

import { createElement, appendChildren } from "@/utils/dom";
import { findTextInPage, groupClaimsByQuote } from "@/utils/text-search";

/** Result of a highlight pass over the page. */
interface HighlightResult {
  readonly highlightedQuotes: Set<string>;
  readonly totalQuotes: number;
}

/** Subset of WXT's ContentScriptContext used by this module. */
interface ContentScriptCtx {
  readonly onInvalidated: (cb: () => void) => void;
  readonly setTimeout: (handler: () => void, timeout?: number) => number;
}

/** Inject highlight.css into the page head (idempotent). */
function injectHighlightCss(): void {
  if (document.head.querySelector('link[href*="highlight"]')) {
    return;
  }
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = browser.runtime.getURL("/highlight.css");
  document.head.appendChild(link);
}

/** Build the hover tooltip card showing claim text, verdict, and article link. */
function createTooltipCard(claims: readonly Claim[], authors: readonly string[]): HTMLElement {
  const card = createElement("div", "ff-tooltip-card");

  const header = createElement("div", "ff-tooltip-header");
  const logo = createElement("img", "ff-tooltip-logo");
  logo.src = browser.runtime.getURL("/icons/icon-48.png");
  logo.alt = "Full Fact";
  appendChildren(header, logo, createElement("span", "ff-tooltip-title", "Full Fact"));
  card.appendChild(header);

  const body = createElement("div", "ff-tooltip-body");
  for (const claim of claims) {
    const claimBlock = createElement("div", "ff-tooltip-claim");
    appendChildren(
      claimBlock,
      createElement("div", "ff-tooltip-label", "Claim"),
      createElement("div", "ff-tooltip-claim-text", claim.claim),
      createElement("div", "ff-tooltip-label", "Verdict"),
      createElement("div", "ff-tooltip-conclusion-text", claim.conclusion),
    );
    body.appendChild(claimBlock);
  }
  card.appendChild(body);

  const footer = createElement("div", "ff-tooltip-footer");
  if (authors.length > 0) {
    footer.appendChild(
      createElement("div", "ff-tooltip-author", `Fact checked by ${authors.join(", ")}`),
    );
  }
  const firstClaim = claims[0];
  if (firstClaim) {
    const link = createElement("a", "ff-tooltip-link", "Read more on Full Fact \u2192");
    link.href = firstClaim.fullFactUrl;
    link.target = "_blank";
    link.rel = "noopener";
    footer.appendChild(link);
  }
  card.appendChild(footer);

  return card;
}

/** Position the tooltip above or below the highlight, whichever has more room. */
function positionTooltip(card: HTMLElement, highlightEl: HTMLElement): void {
  const rect = highlightEl.getBoundingClientRect();
  const spaceAbove = rect.top;
  const cardHeight = 300; // estimate

  card.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 400))}px`;

  if (spaceAbove > cardHeight) {
    card.style.bottom = `${window.innerHeight - rect.top + 8}px`;
    card.style.top = "auto";
  } else {
    card.style.top = `${rect.bottom + 8}px`;
    card.style.bottom = "auto";
  }
}

/** Wrap a text range in a highlight span and wire up the hover tooltip. */
function attachHighlight(range: Range, claims: readonly Claim[], authors: readonly string[]): void {
  const highlight = document.createElement("span");
  highlight.className = "ff-highlight";
  try {
    range.surroundContents(highlight);
  } catch (err) {
    if (!(err instanceof DOMException)) {
      throw err;
    }
    // Range spans multiple elements; wrap contents manually
    highlight.appendChild(range.extractContents());
    range.insertNode(highlight);
  }

  const card = createTooltipCard(claims, authors);
  document.body.appendChild(card);

  let hideTimeout: ReturnType<typeof setTimeout>;

  function showCard(): void {
    clearTimeout(hideTimeout);
    positionTooltip(card, highlight);
    card.classList.add("ff-tooltip-visible");
  }

  function scheduleHide(): void {
    hideTimeout = setTimeout(() => {
      card.classList.remove("ff-tooltip-visible");
    }, 200);
  }

  highlight.addEventListener("mouseenter", showCard);
  highlight.addEventListener("mouseleave", scheduleHide);
  card.addEventListener("mouseenter", () => clearTimeout(hideTimeout));
  card.addEventListener("mouseleave", scheduleHide);
}

/**
 * Find and highlight claim quotations on the page.
 * Wraps each match in a highlight span with a hover tooltip showing the verdict.
 */
export function highlightClaims(match: FactCheck): HighlightResult {
  injectHighlightCss();

  const claimsByQuote = groupClaimsByQuote(match.claims);
  const highlightedQuotes = new Set<string>();

  for (const [key, group] of claimsByQuote) {
    const range = findTextInPage(group.quotationText);
    if (!range) {
      continue;
    }

    try {
      highlightedQuotes.add(key);
      attachHighlight(range, group.claims, match.authors);
    } catch (err) {
      console.warn("Full Fact: failed to highlight claim:", key, err);
    }
  }

  return {
    highlightedQuotes,
    totalQuotes: claimsByQuote.size,
  };
}

/**
 * Watch for dynamically loaded content and highlight new matches.
 * Debounced MutationObserver, disconnects when all quotes are found
 * or the content script is invalidated.
 */
export function observeDynamicContent(
  ctx: ContentScriptCtx,
  match: FactCheck,
  highlightedQuotes: Set<string>,
  totalQuotes: number,
): void {
  const claimsByQuote = groupClaimsByQuote(match.claims);
  let debounceTimer: number;

  const observer = new MutationObserver(() => {
    clearTimeout(debounceTimer);
    debounceTimer = ctx.setTimeout(() => {
      try {
        for (const [key, group] of claimsByQuote) {
          if (highlightedQuotes.has(key)) {
            continue;
          }

          const range = findTextInPage(group.quotationText);
          if (!range) {
            continue;
          }

          try {
            highlightedQuotes.add(key);
            attachHighlight(range, group.claims, match.authors);
          } catch (err) {
            console.warn("Full Fact: failed to highlight claim:", key, err);
          }
        }

        if (highlightedQuotes.size >= totalQuotes) {
          observer.disconnect();
        }
      } catch (err) {
        console.warn("Full Fact: highlight update failed:", (err as Error).message);
      }
    }, 500);
  });

  observer.observe(document.body, { childList: true, subtree: true });

  ctx.onInvalidated(() => {
    clearTimeout(debounceTimer);
    observer.disconnect();
  });
}
