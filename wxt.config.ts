import { defineConfig } from "wxt";

export default defineConfig({
  srcDir: "src",
  vite: () => ({
    resolve: {
      extensions: [".ts", ".tsx", ".mts", ".mjs", ".js", ".jsx", ".json"],
    },
  }),
  manifest: {
    name: "Full Fact",
    description: "See fact checks for claims on the page you're viewing.",
    icons: {
      "16": "icons/icon-16.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png",
    },
    web_accessible_resources: [
      {
        resources: ["data/fact-checks.json", "highlight.css", "icons/*"],
        matches: ["<all_urls>"],
      },
    ],
  },
});
