import { describe, expect, it } from "vitest";
import { HealthState } from "../board/ui.js";
import { newTaskProject, pickable, pickerOption } from "./project-pick.js";
import { ALL, MISSING, project } from "./project-test-fixtures.js";

const dead = project("DEAD", { health: MISSING });
const gdm = project("GDM", { configured: true });
const tpops = project("TPOPS", { configured: false });

describe("pickable", () => {
	it("leaves out the all tracker and archived projects", () => {
		const old = project("OLD", { archived: true });

		expect(pickable([ALL, gdm, old, tpops]).map((item) => item.prefix)).toEqual(
			["GDM", "TPOPS"],
		);
	});
});

describe("pickerOption", () => {
	it("marks a project with a missing bb project and disables it", () => {
		const option = pickerOption(dead);

		expect(option.label).toBe("DEAD · DEAD project (bb project missing)");
		expect(option.disabled).toBe(true);
	});

	it("keeps a healthy project enabled, with its machine and set-up note", () => {
		expect(
			pickerOption(
				project("SRV", {
					machine: { id: "h1", name: "Server" },
					configured: false,
				}),
			),
		).toEqual({
			value: "id-SRV",
			label: "SRV · SRV project · Server (not set up)",
			disabled: false,
		});
	});

	it("does not disable a project whose health is only unknown or has no source", () => {
		for (const state of [
			HealthState.Unknown,
			HealthState.NoSourceOnMachine,
			HealthState.Ok,
		]) {
			expect(
				pickerOption(project("X", { health: { state, detail: null } }))
					.disabled,
			).toBe(false);
		}
	});
});

describe("newTaskProject", () => {
	it("takes the last used project while it is healthy", () => {
		expect(newTaskProject([ALL, dead, tpops, gdm], tpops.id)?.id).toBe(
			tpops.id,
		);
	});

	it("skips a last used project whose bb project is gone, or that is archived, or gone from the list", () => {
		expect(newTaskProject([ALL, dead, gdm], dead.id)?.id).toBe(gdm.id);
		expect(
			newTaskProject([ALL, project("OLD", { archived: true }), gdm], "id-OLD")
				?.id,
		).toBe(gdm.id);
		expect(newTaskProject([ALL, gdm], "gone")?.id).toBe(gdm.id);
	});

	it("defaults to the first healthy project, preferring a set-up one, never a dead first one", () => {
		expect(newTaskProject([ALL, dead, tpops, gdm], null)?.id).toBe(gdm.id);
		expect(newTaskProject([ALL, dead, tpops], null)?.id).toBe(tpops.id);
	});

	it("is null when no project can take a task", () => {
		expect(newTaskProject([ALL, dead], null)).toBeNull();
		expect(newTaskProject([ALL], null)).toBeNull();
	});
});

describe("the Hermes project (ADR 0071)", () => {
	it("shows in the picker disabled and is never the default for a new task", () => {
		const hermes = project("HRM", {
			health: { state: HealthState.Hermes, detail: null },
		});

		expect(pickerOption(hermes)).toMatchObject({
			label: "HRM · HRM project (Hermes cards only)",
			disabled: true,
		});
		expect(newTaskProject([ALL, hermes, gdm], hermes.id)?.id).toBe(gdm.id);
		expect(newTaskProject([ALL, hermes], null)).toBeNull();
	});
});
