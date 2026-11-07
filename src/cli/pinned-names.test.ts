import { describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import { addVersion } from "../../test/fakes/versioned-tasks.js";
import { CLI_SPEC } from "../../test/fixtures/cli-flow.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { pinnedNames } from "./pinned-names.js";

// The names of a new task's stored pin after `spec` is stored (null: no version).
const namesUnder = (spec: unknown) => {
	const versioned = createVersionedEngine();

	try {
		if (spec !== null) {
			addVersion(versioned, spec);
		}

		const deps = { store: versioned.store, engine: () => versioned.engine };

		return pinnedNames(deps, versioned.addTask("task"));
	} finally {
		versioned.reset();
	}
};

describe("pinnedNames", () => {
	it("gives kanban's names without a version", () => {
		expect(namesUnder(null)).toEqual({
			stages: Object.keys(KANBAN_SPEC.stages),
			effects: Object.keys(KANBAN_SPEC.effects),
		});
	});

	it("gives a stored pin's own stages and effects, without internal names", () => {
		const names = namesUnder(CLI_SPEC);

		expect(names?.stages).toContain("security");
		expect(names?.effects).toContain("redo");
		expect(names?.effects).not.toContain("enter");
		expect(names?.effects).not.toContain("displace");
		expect(names?.effects).not.toContain("repin");
	});

	it("is undefined for an unreadable pin", () => {
		expect(namesUnder({ name: "broken" })).toBeUndefined();
	});
});
