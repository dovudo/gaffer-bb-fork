import type Database from "better-sqlite3";
import { countRow } from "./schemas.js";
import type { FlowVersion } from "./types.js";

// Throws `Project not found: <id>`. `spec` is kept byte-for-byte; the caller (applyFlowVersion)
// passes JSON.stringify of the spec parseFlowSpec returned, never the raw input (ADR 0016).
export const flowVersionAdd = (
	db: Database.Database,
	getFlowVersion: (id: number) => FlowVersion | undefined,
): Database.Transaction<(projectId: string, spec: string) => FlowVersion> =>
	db.transaction((projectId: string, spec: string): FlowVersion => {
		if (!db.prepare("SELECT 1 FROM projects WHERE id = ?").get(projectId)) {
			throw new Error(`Project not found: ${projectId}`);
		}

		const last = db
			.prepare(
				"SELECT COALESCE(MAX(version), 0) AS count FROM flow_versions WHERE project_id = ?",
			)
			.get(projectId);
		const added = db
			.prepare(
				"INSERT INTO flow_versions (project_id, version, spec, created_at) VALUES (?, ?, ?, ?)",
			)
			.run(
				projectId,
				countRow.parse(last).count + 1,
				spec,
				new Date().toISOString(),
			);
		const version = getFlowVersion(Number(added.lastInsertRowid));

		if (!version) {
			throw new Error(`Flow version not stored for project ${projectId}`);
		}

		return version;
	});
