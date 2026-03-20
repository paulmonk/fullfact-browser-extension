import { describe, it, expect } from "vitest";

import { createElement, appendChildren } from "./dom";

describe("createElement", () => {
  it("creates an element with the given tag and class", () => {
    const el = createElement("div", "my-class");
    expect(el.tagName).toBe("DIV");
    expect(el.className).toBe("my-class");
    expect(el.textContent).toBe("");
  });

  it("sets textContent when provided", () => {
    const el = createElement("span", "label", "Hello");
    expect(el.textContent).toBe("Hello");
  });

  it("does not set textContent when undefined", () => {
    const el = createElement("p", "empty");
    expect(el.textContent).toBe("");
  });
});

describe("appendChildren", () => {
  it("appends multiple children to a parent", () => {
    const parent = document.createElement("div");
    const a = document.createElement("span");
    const b = document.createElement("em");
    appendChildren(parent, a, b);
    expect(parent.children).toHaveLength(2);
    expect(parent.children[0]).toBe(a);
    expect(parent.children[1]).toBe(b);
  });
});
