import type Database from "better-sqlite3";
import { flowVersionAdd } from "./flow-version-add.js";
import { flowVersionColumns } from "./sql.js";
import type { FlowVersion } from "./types.js";
import { flowVersionRow } from "./version-rows.js";

// Immutable, numbered 1, 2, … per project; the latest is the active one (ADR 0016).
export const flowVersionFunctions = (db: Database.Database) => {
	const select = `SELECT ${flowVersionColumns} FROM flow_versions`;
	const one = (row: unknown) =>
		row === undefined ? undefined : flowVersionRow.parse(row);

	const getFlowVersion = (id: number): FlowVersion | undefined =>
		one(db.prepare(`${select} WHERE id = ?`).get(id));

	const listFlowVersions = (projectId: string): FlowVersion[] =>
		db
			.prepare(`${select} WHERE project_id = ? ORDER BY version`)
			.all(projectId)
			.map((row) => flowVersionRow.parse(row));

	// Every project's versions, by id: the registered union reads them all.
	const allFlowVersions = (): FlowVersion[] =>
		db
			.prepare(`${select} ORDER BY id`)
			.all()
			.map((row) => flowVersionRow.parse(row));

	const latestFlowVersion = (projectId: string): FlowVersion | undefined =>
		one(
			db
				.prepare(`${select} WHERE project_id = ? ORDER BY version DESC LIMIT 1`)
				.get(projectId),
		);

	return {
		addFlowVersion: flowVersionAdd(db, getFlowVersion),
		listFlowVersions,
		allFlowVersions,
		getFlowVersion,
		latestFlowVersion,
	};
};
