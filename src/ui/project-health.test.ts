import { describe, expect, it } from "vitest";
import { HealthState } from "../board/ui.js";
import {
	BadgeTone,
	healthBadge,
	isBbMissing,
	isHermesProject,
	noNewTasks,
} from "./project-health.js";
import { MISSING } from "./project-test-fixtures.js";

describe("healthBadge", () => {
	it("gives no badge for a project whose health is not known to the server", () => {
		expect(healthBadge(undefined)).toBeNull();
	});

	it("is quiet and fix-free when ok", () => {
		expect(healthBadge({ state: HealthState.Ok, detail: null })).toMatchObject({
			label: "bb ok",
			tone: BadgeTone.Ok,
			fix: null,
		});
	});

	it("is a red 'bb project missing' with the server's detail as the tip and Relink as the fix", () => {
		const badge = healthBadge({
			state: HealthState.BbMissing,
			detail: "bb project proj_x no longer exists",
		});

		expect(badge).toMatchObject({
			label: "bb project missing",
			tone: BadgeTone.Bad,
			tip: "bb project proj_x no longer exists",
		});
		expect(badge?.fix).toContain("Relink");
	});

	it("is a warning for a machine without a source, with a fix", () => {
		const badge = healthBadge({
			state: HealthState.NoSourceOnMachine,
			detail: null,
		});

		expect(badge).toMatchObject({
			label: "no source on machine",
			tone: BadgeTone.Warn,
		});
		expect(badge?.fix).toContain("Relink");
	});

	it("is muted, not red, when bb could not be asked", () => {
		const badge = healthBadge({
			state: HealthState.Unknown,
			detail: "could not check: fetch failed",
		});

		expect(badge).toMatchObject({
			label: "health unknown",
			tone: BadgeTone.Muted,
			tip: "could not check: fetch failed",
			fix: null,
		});
	});

	it("tells a project with a missing bb project from the others", () => {
		expect(
			isBbMissing({ health: { state: HealthState.BbMissing, detail: null } }),
		).toBe(true);
		expect(
			isBbMissing({ health: { state: HealthState.Unknown, detail: null } }),
		).toBe(false);
		expect(isBbMissing({})).toBe(false);
	});
});

describe("the Hermes project (ADR 0071)", () => {
	it("is a quiet 'Hermes' badge with nothing to fix, and takes no new task", () => {
		const health = { state: HealthState.Hermes, detail: null };

		expect(healthBadge(health)).toMatchObject({
			label: "Hermes",
			tone: BadgeTone.Muted,
			fix: null,
		});
		expect(isBbMissing({ health })).toBe(false);
		expect(isHermesProject({ health })).toBe(true);
		expect(noNewTasks({ health })).toBe("(Hermes cards only)");
		expect(noNewTasks({ health: MISSING })).toBe("(bb project missing)");
		expect(noNewTasks({})).toBeNull();
	});
});
