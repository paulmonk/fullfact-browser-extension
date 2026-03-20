import type { FactCheck } from "@/types";

let urlMap: Map<string, FactCheck> | null = null;

/**
 * Strip a URL down to origin + pathname for matching.
 * Lowercases scheme and host. Falls back to the raw string if parsing fails.
 */
export function normaliseUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.origin + u.pathname;
  } catch {
    console.warn("Full Fact: could not parse URL, using raw value:", raw);
    return raw;
  }
}

/** Clear the cached fact-check data. Mainly useful for tests. */
export function resetCache(): void {
  urlMap = null;
}

/**
 * Fetch pre-transformed data and cache as a Map keyed by sighting URL.
 * Throws on fetch/parse errors so the caller can handle them.
 */
async function load(): Promise<Map<string, FactCheck>> {
  if (urlMap) {
    return urlMap;
  }

  const url = browser.runtime.getURL("/data/fact-checks.json");
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Full Fact: failed to load data - status ${resp.status}`);
  }

  const parsed: unknown = await resp.json();
  if (!Array.isArray(parsed)) {
    throw new Error("Full Fact: data is not an array");
  }

  const result = new Map<string, FactCheck>();
  for (const entry of parsed as FactCheck[]) {
    result.set(entry.sightingUrl, entry);
  }
  if (result.size === 0) {
    return result;
  }
  urlMap = result;
  return urlMap;
}

/** Look up a page URL in the fact-check data. Returns null on miss. Throws on load failure. */
export async function lookup(pageUrl: string): Promise<FactCheck | null> {
  const map = await load();
  const normalised = normaliseUrl(pageUrl);
  return map.get(normalised) ?? null;
}
