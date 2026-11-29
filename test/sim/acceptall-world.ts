// The world of «Принять все рекомендации» (test/sim/acceptall.sim.test.ts): waiting tasks with a ready brief, an
// RPC that checks every input against the board's contract as the bb bridge does («Rpc input validation failed»),
// and the board store's act, markHuman and approve. The panel's own code runs on it unchanged: load.ts reads the
// cards, detachedActions and stageEffect run the options, bulk.ts and bulk-run.ts apply what the guard lets through.
import type {
	PluginRpcCallArgs,
	PluginRpcResult,
} from "@get-bb/plugin-sdk/app";
import { z } from "zod";
import type { rpcContract } from "../../src/board/index.js";
import { rpcContract as contract } from "../../src/board/index.js";
import {
	type BoardLayout,
	ColumnRole,
	DragRule,
	type LayoutAction,
	type TaskDetail,
} from "../../src/board/ui.js";
import { BriefState } from "../../src/store/brief-state.js";
import type { OwnerBrief } from "../../src/ui/index.js";
import { boardRow } from "../fixtures/board-row.js";
import { column } from "../fixtures/layouts.js";
import { simDetail } from "./acceptall-detail.js";

type Contract = typeof rpcContract;
type Method = Extract<keyof Contract, string>;
type Handlers = Partial<
	Record<Method, (input: { key: string }) => Promise<unknown>>
>;

export type SimTask = {
	key: string;
	stage: string;
	actions: LayoutAction[];
	brief: OwnerBrief;
};

export type Call = { method: string; input: unknown };

const keyOf = z.object({ key: z.string() });

// Kanban's review and needs_human in their lanes: the decision card shows for both.
export const LAYOUT: BoardLayout = {
	columns: [
		{ ...column("review", "Review"), role: ColumnRole.Review },
		column("needs_human", "Needs human", DragRule.Free),
	],
	fallback: [],
};

export const acceptWorld = (tasks: readonly SimTask[]) => {
	const calls: Call[] = [];
	const marked: string[] = [];
	// What the server throws for a method on a task, once each: `${method} ${key}` → message.
	const refusals = new Map<string, string>();
	const detail = (key: string): TaskDetail => {
		const task = tasks.find((item) => item.key === key);

		if (!task) {
			throw new Error(`Gaffer: task ${key} not found`);
		}

		return simDetail(task.key, task.stage, task.actions, {
			state: BriefState.Ready,
			since: 1,
			brief: task.brief,
		});
	};
	const refuse = (method: string, key: string) => {
		const message = refusals.get(`${method} ${key}`);

		if (message !== undefined) {
			refusals.delete(`${method} ${key}`);
			throw new Error(message);
		}
	};
	const handlers: Handlers = {
		task: async ({ key }) => detail(key),
		questionList: async () => [],
		requestChanges: async ({ key }) => detail(key),
		investigate: async () => ({ threadId: "thr_investigation" }),
		approve: async ({ key }) => detail(key),
		rebuild: async ({ key }) => ({ ok: true, detail: detail(key) }),
		markMerged: async ({ key }) => ({ ok: true, detail: detail(key) }),
		runAction: async ({ key }) => ({ ok: true, detail: detail(key) }),
	};

	const call = async <Name extends Method>(
		method: Name,
		...args: PluginRpcCallArgs<Contract[Name]>
	): Promise<PluginRpcResult<Contract[Name]>> => {
		const input: unknown = args[0] ?? {};

		// The bb bridge refuses an input its contract does not take before the server sees it.
		if (!contract[method].input.safeParse(input).success) {
			throw new Error("Rpc input validation failed");
		}

		calls.push({ method, input });

		const handler = handlers[method];
		const { key } = keyOf.parse(input);

		if (!handler) {
			throw new Error(`no fake for ${method}`);
		}

		refuse(method, key);

		const output = contract[method].output.parse(await handler({ key }));

		// The one cast of the fake: the output was just parsed by this method's own schema, which TypeScript cannot
		// relate to the generic method's result type.
		return output as PluginRpcResult<Contract[Name]>;
	};

	const board = {
		act: <Result>(action: () => Promise<Result>) => action(),
		markHuman: (key: string) => {
			marked.push(key);
		},
		approve: async (key: string) => rpc.call("approve", { key }),
	};
	const rpc = { call };

	return {
		rpc,
		board,
		calls,
		marked,
		refusals,
		rows: tasks.map((task) => ({
			...boardRow(task.key, task.stage, 1),
			briefQuestion: task.brief.question,
		})),
	};
};
