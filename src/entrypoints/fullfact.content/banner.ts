import type { FactCheck } from "@/types";

import { createElement, appendChildren } from "@/utils/dom";

/**
 * Build the banner and claims panel inside a container (from createShadowRootUi).
 * Muted style is used when no claim text was found on the page.
 */
export function mountBanner(container: HTMLElement, match: FactCheck, muted: boolean): void {
  const bannerClass = muted ? "ff-banner ff-banner-muted" : "ff-banner";
  const banner = createElement("div", bannerClass);
  banner.setAttribute("role", "alert");

  const logo = createElement("img", "ff-banner-logo");
  logo.src = browser.runtime.getURL("/icons/icon-48.png");
  logo.alt = "Full Fact";

  const textWrap = createElement("div", "ff-banner-text-wrap");
  textWrap.appendChild(createElement("span", "ff-banner-text", `Full Fact: ${match.title}`));

  if (match.authors.length > 0) {
    textWrap.appendChild(
      createElement("span", "ff-banner-author", `Fact checked by ${match.authors.join(", ")}`),
    );
  }

  const content = createElement("div", "ff-banner-content");
  appendChildren(content, logo, textWrap);

  const closeBtn = createElement("button", "ff-banner-close", "\u00D7");
  closeBtn.setAttribute("aria-label", "Close");

  appendChildren(banner, content, closeBtn);

  // Claims panel (hidden by default)
  const panel = createElement("div", "ff-banner-panel");
  const grid = createElement("div", "ff-banner-panel-grid");

  if (match.claims.length > 0) {
    // Deduplicate claims by claim text for the panel display
    const seen = new Set<string>();
    for (const claim of match.claims) {
      if (seen.has(claim.claim)) {
        continue;
      }
      seen.add(claim.claim);

      const item = createElement("a", "ff-banner-panel-item");
      item.href = claim.fullFactUrl || match.fullFactUrl;
      item.target = "_blank";
      item.rel = "noopener";

      appendChildren(
        item,
        createElement("span", "ff-banner-panel-label", "Claim"),
        createElement("span", "ff-banner-panel-claim", claim.claim),
        createElement("span", "ff-banner-panel-label", "Verdict"),
        createElement("span", "ff-banner-panel-verdict", claim.conclusion),
        createElement("span", "ff-banner-panel-arrow", "Read more on Full Fact \u2192"),
      );
      grid.appendChild(item);
    }
  }

  panel.appendChild(grid);

  banner.addEventListener("click", (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest(".ff-banner-close")) {
      container.parentElement?.remove();
      return;
    }
    if (target.closest(".ff-banner-panel-item")) {
      return;
    }
    panel.classList.toggle("ff-banner-panel-open");
  });

  container.appendChild(banner);
  container.appendChild(panel);
}
