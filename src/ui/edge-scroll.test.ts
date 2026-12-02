import { describe, expect, it } from "vitest";
import { EDGE_MAX_SPEED, EDGE_ZONE, edgeScrollSpeed } from "./edge-scroll.js";

const box = { left: 100, right: 1100, top: 50, bottom: 650 };
const at = (x: number, y = 300) => edgeScrollSpeed({ x, y }, box);

describe("edgeScrollSpeed", () => {
	it("does not scroll between the edge zones", () => {
		expect(at(600)).toBe(0);
		expect(at(100 + EDGE_ZONE)).toBe(0);
		expect(at(1100 - EDGE_ZONE)).toBe(0);
	});

	it("scrolls left near the left edge and right near the right edge", () => {
		expect(at(150)).toBeLessThan(0);
		expect(at(1050)).toBeGreaterThan(0);
	});

	it("grows toward the edge, up to the most at the edge itself", () => {
		expect(at(1100 - EDGE_ZONE + 1)).toBe(1);
		expect(at(1060)).toBeLessThan(at(1090));
		expect(at(140)).toBeGreaterThan(at(110));
		expect(at(1100)).toBe(EDGE_MAX_SPEED);
		expect(at(100)).toBe(-EDGE_MAX_SPEED);
	});

	it("does not scroll for a pointer outside the board", () => {
		expect(at(90)).toBe(0);
		expect(at(1110)).toBe(0);
		expect(at(1090, 40)).toBe(0);
		expect(at(1090, 700)).toBe(0);
	});

	it("takes the nearer edge when the board is narrower than both zones", () => {
		const narrow = { left: 0, right: 100, top: 0, bottom: 100 };

		expect(edgeScrollSpeed({ x: 20, y: 50 }, narrow)).toBeLessThan(0);
		expect(edgeScrollSpeed({ x: 80, y: 50 }, narrow)).toBeGreaterThan(0);
	});
});
