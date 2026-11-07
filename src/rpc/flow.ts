import type { z } from "zod";
import { applyFlowVersion, type Engine, migrateFlow } from "../engine/index.js";
import { type ApplyMode, versionEntry } from "../versions/index.js";
import type {
	ApplyFlowOutput,
	FlowVersionsOutput,
	MigrateFlowOutput,
} from "./contract-flow.js";

type Refused = { ok: false; issues: string[] };

const STARTING: Refused = { ok: false, issues: ["Gaffer engine is starting"] };

// A thrown error comes back as data, as engineCall's refusal does.
const refused = (error: unknown): Refused => ({
	ok: false,
	issues: [error instanceof Error ? error.message : String(error)],
});

// With no engine each handler returns `{ ok: false, issues: ["Gaffer engine is starting"] }`.
// flowVersions reads engine.store.listFlowVersions and engine.store.taskPins. An unreadable version never
// fails the request: its entry has `spec` null (text not JSON) or the parsed JSON, and `issue` set.
export const flowVersionsHandler = async (
	engine: Engine | null,
	projectId: string,
): Promise<z.infer<typeof FlowVersionsOutput>> => {
	if (!engine) {
		return STARTING;
	}

	try {
		const versions = engine.store.listFlowVersions(projectId).map(versionEntry);

		return { ok: true, versions, pins: engine.store.taskPins(projectId) };
	} catch (error) {
		return refused(error);
	}
};

export const applyFlowHandler = async (
	engine: Engine | null,
	input: { projectId: string; spec: unknown; mode: ApplyMode },
): Promise<z.infer<typeof ApplyFlowOutput>> =>
	engine
		? applyFlowVersion(engine, input.projectId, input.spec, input.mode).catch(
				refused,
			)
		: STARTING;

export const migrateFlowHandler = async (
	engine: Engine | null,
	projectId: string,
): Promise<z.infer<typeof MigrateFlowOutput>> =>
	engine ? migrateFlow(engine, projectId).catch(refused) : STARTING;
