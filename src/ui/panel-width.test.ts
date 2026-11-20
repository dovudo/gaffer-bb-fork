import { describe, expect, it } from "vitest";
import { MIN_PANEL_WIDTH, panelWidth } from "./panel-width.js";

describe("panelWidth", () => {
	it("gives the dragged width in pixels", () => {
		expect(panelWidth("normal", 420)).toBe("420px");
		expect(panelWidth("normal", 512.6)).toBe("513px");
	});

	it("never goes below the narrowest panel", () => {
		expect(panelWidth("normal", 100)).toBe(`${MIN_PANEL_WIDTH}px`);
		expect(panelWidth("normal", -5)).toBe(`${MIN_PANEL_WIDTH}px`);
		expect(panelWidth("normal", Number.NaN)).toBe(`${MIN_PANEL_WIDTH}px`);
	});

	it("keeps wide at least as wide as the dragged width", () => {
		expect(panelWidth("wide", 420)).toBe("max(66%, 420px)");
	});

	it("leaves the full panel to fill the row", () => {
		expect(panelWidth("full", 420)).toBeNull();
	});
});
