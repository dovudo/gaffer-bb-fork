import type { detailByKey } from "./detail.js";
import type { ConfigResult, PoolState, TaskUsage } from "./schema-stubs.js";
import type { BoardPorts } from "./types.js";
import { RUNNING } from "./working.js";

const NOT_SUPPORTED = "not supported by the Gaffer engine board";
const EMPTY_TOKENS = {
	input: null,
	output: null,
	cacheRead: null,
	cacheWrite: null,
};
const USAGE: TaskUsage = {
	totals: EMPTY_TOKENS,
	byModel: [],
	byPhase: [],
	byAttempt: [],
	wallMs: null,
	costUsd: null,
	costEstimated: true,
	unknownCalls: 0,
	partial: false,
};
const REFUSED: ConfigResult = {
	ok: false,
	issues: [{ path: [], message: NOT_SUPPORTED }],
};

const refuse = (what: string): never => {
	throw new Error(`${what} is ${NOT_SUPPORTED}`);
};

// There are no slots: the pool reports the running tasks against themselves.
const poolOf = (ports: BoardPorts): PoolState => {
	const running = ports.store
		.listTasks()
		.filter((task) => RUNNING.includes(task.stage)).length;

	return { paused: false, shuttingDown: false, running, max: running };
};

// Methods the old board has and this engine has no counterpart for: benign values or a refusal.
export const stubHandlers = (ports: BoardPorts) => ({
	pool: () => poolOf(ports),
	usage: () => USAGE,
	configGet: () => ({
		effective: {},
		file: null,
		override: {},
		sources: {},
		error: `Config is ${NOT_SUPPORTED}`,
		base: null,
	}),
	configSet: () => REFUSED,
	configReset: () => REFUSED,
	relate: (): ReturnType<typeof detailByKey> => refuse("Relations"),
	unrelate: (): ReturnType<typeof detailByKey> => refuse("Relations"),
	trackerList: () =>
		ports.store.listProjects().map((project) => ({
			prefix: project.prefix,
			name: project.name,
			projectId: project.bbProjectId ?? project.id,
			nextNumber: project.nextTaskNumber,
			importedFrom: null,
			createdAt: Date.parse(project.createdAt),
		})),
});
