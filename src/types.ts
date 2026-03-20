/** A fact-checked claim, linked to a quotation found on a page. */
export interface Claim {
  /** The text as it appears on the source page, used for highlighting. */
  readonly quotationText: string;
  /** The claim being fact-checked. */
  readonly claim: string;
  /** Full Fact's verdict. */
  readonly conclusion: string;
  /** URL of the Full Fact article for this claim. */
  readonly fullFactUrl: string;
}

/** A fact check matching a page URL, with one or more claims. */
export interface FactCheck {
  /** Normalised URL where the claims were seen (domain + path only). */
  readonly sightingUrl: string;
  /** URL of the primary Full Fact article. */
  readonly fullFactUrl: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly claims: readonly Claim[];
}

/** Claims grouped by normalised quotation text, for batch highlighting. */
export interface ClaimGroup {
  /** Quotation text from the first claim in the group. */
  readonly quotationText: string;
  readonly claims: readonly Claim[];
}
