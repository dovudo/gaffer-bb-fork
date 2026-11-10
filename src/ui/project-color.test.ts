import { describe, expect, it } from "vitest";
import {
	PROJECT_PALETTE,
	projectColor,
	trackerColor,
} from "./project-color.js";

const hslToRgb = (hue: number, saturation: number, lightness: number) => {
	const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
	const part = (offset: number) => {
		const angle = (offset + hue / 30) % 12;

		return (
			lightness - (chroma / 2) * Math.max(-1, Math.min(angle - 3, 9 - angle, 1))
		);
	};

	return [part(0), part(8), part(4)].map((value) => value * 255);
};

// The colour as RGB 0–255, from `#rrggbb` or `hsl(h s% l%)`.
const rgbOf = (color: string): number[] => {
	if (color.startsWith("#")) {
		return [1, 3, 5].map((at) => Number.parseInt(color.slice(at, at + 2), 16));
	}

	const [hue = 0, saturation = 0, lightness = 0] = (
		color.match(/[\d.]+/g) ?? []
	).map(Number);

	return hslToRgb(hue, saturation / 100, lightness / 100);
};

const distance = (left: number[], right: number[]) =>
	Math.hypot(...left.map((value, at) => value - (right[at] ?? 0)));

describe("trackerColor", () => {
	it("follows the colour index the server gives, not the position in the shown list", () => {
		expect(trackerColor({ colorIndex: 3 }, 0)).toBe(projectColor(3));
		expect(trackerColor({ colorIndex: 0 }, 5)).toBe(projectColor(0));
	});

	it("falls back to the position for a server that sends no index", () => {
		expect(trackerColor({}, 2)).toBe(projectColor(2));
	});

	it("keeps a project's colour when another one is archived and leaves the list", () => {
		const everyone = [{ colorIndex: 0 }, { colorIndex: 1 }, { colorIndex: 2 }];
		const shown = everyone.filter((_, index) => index !== 1);

		expect(shown.map((item, at) => trackerColor(item, at))).toEqual([
			projectColor(0),
			projectColor(2),
		]);
	});
});

describe("projectColor", () => {
	it("starts with a palette of at least 16 colours", () => {
		expect(PROJECT_PALETTE.length).toBeGreaterThanOrEqual(16);
		expect(projectColor(0)).toBe(PROJECT_PALETTE[0]);
	});

	it("has no yellow or amber, the colour of 'needs you'", () => {
		for (const color of PROJECT_PALETTE) {
			const [red = 0, green = 0, blue = 0] = rgbOf(color);

			// Yellow/amber: strong red and green, weak blue.
			expect(red > 180 && green > 120 && blue < 80).toBe(false);
		}
	});

	it("is deterministic by index", () => {
		expect(projectColor(23)).toBe(projectColor(23));
	});

	it("gives 40 projects 40 noticeably different colours", () => {
		const colors = Array.from({ length: 40 }, (_, index) =>
			projectColor(index),
		);
		const rgb = colors.map(rgbOf);
		let closest = Number.POSITIVE_INFINITY;

		for (const [at, left] of rgb.entries()) {
			for (const right of rgb.slice(at + 1)) {
				closest = Math.min(closest, distance(left, right));
			}
		}

		expect(new Set(colors).size).toBe(40);
		expect(closest).toBeGreaterThan(30);
	});
});
