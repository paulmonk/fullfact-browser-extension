import type { FactCheck } from "@/types";

import "./banner.css";
import { lookup } from "@/data/provider";

import { mountBanner } from "./banner";
import { highlightClaims, observeDynamicContent } from "./highlight";

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",
  cssInjectionMode: "ui",

  async main(ctx) {
    let match: FactCheck | null;
    try {
      match = await lookup(window.location.href);
    } catch (err) {
      console.error("Full Fact: failed to load fact-check data:", err);
      return;
    }
    if (!match || !document.body) {
      return;
    }

    let highlightedQuotes = new Set<string>();
    let totalQuotes = 0;
    try {
      const result = highlightClaims(match);
      highlightedQuotes = result.highlightedQuotes;
      totalQuotes = result.totalQuotes;
    } catch (err) {
      console.error("Full Fact: failed to highlight claims:", err);
    }

    try {
      const ui = await createShadowRootUi(ctx, {
        name: "fullfact-banner",
        position: "overlay",
        onMount(container) {
          mountBanner(container, match, highlightedQuotes.size === 0);
        },
      });
      ui.mount();
    } catch (err) {
      console.error("Full Fact: failed to mount banner UI:", err);
    }

    ctx.onInvalidated(() => {
      document.querySelectorAll(".ff-highlight").forEach((el) => {
        const parent = el.parentNode;
        if (parent) {
          while (el.firstChild) parent.insertBefore(el.firstChild, el);
          parent.removeChild(el);
        }
      });
      for (const el of document.querySelectorAll(".ff-tooltip-card")) {
        el.remove();
      }
    });

    if (highlightedQuotes.size < totalQuotes) {
      try {
        observeDynamicContent(ctx, match, highlightedQuotes, totalQuotes);
      } catch (err) {
        console.warn("Full Fact: failed to start dynamic content observer:", err);
      }
    }
  },
});
