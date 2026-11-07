import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { versionEntry } from "./entry.js";

const rowOf = (spec: string) => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });

	return store.addFlowVersion(project.id, spec);
};

describe("versionEntry", () => {
	it("gives a readable row its JSON and no issue", () => {
		const row = rowOf(JSON.stringify(KANBAN_SPEC));

		expect(versionEntry(row)).toEqual({
			id: row.id,
			version: 1,
			spec: KANBAN_SPEC,
			issue: null,
			createdAt: row.createdAt,
		});
	});

	it("keeps the JSON of an invalid spec and names the issue", () => {
		const entry = versionEntry(rowOf('{"name":"x"}'));

		expect(entry.spec).toEqual({ name: "x" });
		expect(entry.issue).toMatch(/^flow version 1 of project .* is invalid: /u);
	});

	it("gives text that is not JSON a null spec", () => {
		const entry = versionEntry(rowOf("not json"));

		expect(entry.spec).toBeNull();
		expect(entry.issue).toMatch(/is invalid: /u);
	});
});
