import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { cliSpec } from "../../src/cli/index.js";
import { BriefState } from "../../src/store/brief-state.js";
import { fakeThreads } from "../../src/threads/index.js";
import { action } from "../../src/ui/decision-fixtures.js";
import { createTestEngine } from "../fakes/engine.js";
import { simDetail } from "../sim/acceptall-detail.js";
import { boardRow } from "./board-row.js";
import { failedHermes } from "./focus.js";
import { type FocusTask, fakeFocus } from "./focus-source.js";

const NO_BRIEF = { state: BriefState.Failed, since: null, brief: null };
const REVIEW = { accept: "approve", back: "rework", plan: false, marks: null };
const STALLED = [
	action("rebuild", { builtIn: true }),
	action("restart", { builtIn: true }),
];

const task = (
	key: string,
	stage: string,
	since: number | null,
	extra: Partial<FocusTask["row"]> = {},
) => ({
	row: {
		...boardRow(key, stage, since ?? 9),
		waitingSince: since,
		attention: stage === "needs_human",
		...extra,
	},
	detail: {
		...simDetail(key, stage, extra.actions ?? [], NO_BRIEF),
		brief: null,
	},
});

// TP-1 in Review, TP-2 a Hermes card whose message failed, TP-3 a stalled stop, TP-4 a start question, TP-5 in
// the backlog; the CLI over them with a recording FocusSource.
export const focusCli = (refuse: string | null = null) => {
	const base = createTestEngine();
	const project = base.store.createProject({
		prefix: "TP",
		name: "ExampleProject",
		bbProjectId: "proj_tp",
	});

	for (const title of ["t1", "t2", "t3", "t4", "t5"]) {
		base.store.createTask({ projectId: project.id, title });
	}

	const stalled = task("TP-3", "needs_human", 1_000, { actions: STALLED });
	const tasks: FocusTask[] = [
		task("TP-1", "review", 3_000, { review: REVIEW }),
		{
			...task("TP-2", "needs_human", 2_000, { hermes: { line: "Hermes" } }),
			hermes: failedHermes(),
		},
		{
			...stalled,
			detail: {
				...stalled.detail,
				history: [
					{
						at: 1,
						event: "needs-human",
						detail: "Evaluator: stalled for 3 rounds",
					},
				],
			},
		},
		task("TP-4", "backlog", 500, {
			proposal: { id: "prp_1", summary: "Да, стоит сделать. Два шага." },
		}),
		task("TP-5", "backlog", null),
	];
	const { source, calls } = fakeFocus(tasks, refuse);
	const threads = fakeThreads();
	const cli = cliSpec({
		store: base.store,
		engine: () => base.engine,
		threads: threads.threads,
		readFile: async () => "",
		changed: () => {},
		engineStatus: () => ({ ready: true, message: null }),
		focus: source,
	});
	const json = async (argv: string[], ctx: PluginCliContext = {}) => {
		const result = await cli.run([...argv, "--json"], ctx);

		return {
			exitCode: result.exitCode,
			body: JSON.parse(result.stdout ?? "null"),
		};
	};

	return { ...base, project, tasks, calls, run: cli.run, json };
};
