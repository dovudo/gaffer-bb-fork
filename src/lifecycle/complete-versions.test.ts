import { afterEach, describe, expect, it } from "vitest";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { BlockKind } from "../blocks/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../spec/index.js";
import { goto } from "../spec/test-spec.js";
import { lifecycleHandlers } from "./index.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

// KANBAN plus `coding`, a build stage completed by `coded`.
const CODING_SPEC: FlowSpec = {
	...KANBAN_SPEC,
	stages: {
		...KANBAN_SPEC.stages,
		coding: { onEnter: "code", actions: ["coded", "cancel"] },
	},
	effects: {
		...KANBAN_SPEC.effects,
		code: {
			block: BlockKind.Build,
			params: { finished: "review" },
			label: "Code",
		},
		coded: { ...goto("review"), label: "Coded" },
	},
	columns: [
		...KANBAN_SPEC.columns,
		{ stage: "coding", title: "Coding", icon: "code" },
	],
};

const setup = async (spec: FlowSpec, stage: string) => {
	current = createVersionedEngine();
	const test = current;
	addVersion(test, spec);
	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const core = liveCore(test, coreTaskId);
	core.data = { ...core.data, threadId: "thr-build" };
	test.store.attachThread({
		taskId: task.id,
		threadId: "thr-build",
		presetName: "p",
		title: "t",
	});
	const warnings: string[] = [];
	const handlers = lifecycleHandlers({
		store: test.store,
		engine: () => test.engine,
		warn: (message) => warnings.push(message),
	});

	return { test, core, handlers, warnings };
};

describe("lifecycle under versions", () => {
	it("submits the completion of a custom build stage", async () => {
		const { core, handlers } = await setup(CODING_SPEC, "coding");

		await handlers.idle("thr-build");

		expect(core.effectName).toBe("coded");
	});

	it("submits built for a stored KANBAN copy and nothing in a stage without a completion", async () => {
		const copy = await setup(KANBAN_SPEC, "building");
		await copy.handlers.idle("thr-build");
		expect(copy.core.effectName).toBe("built");
		copy.test.reset();

		const review = await setup(CODING_SPEC, "review");
		await review.handlers.idle("thr-build");
		expect(review.core.effectName).toBeNull();
	});

	it("warns and submits nothing for an unreadable pin", async () => {
		current = createVersionedEngine();
		current.store.addFlowVersion(current.project.id, "{");
		const test = current;
		const { task, coreTaskId } = await idleTaskIn(test, "building");
		const core = liveCore(test, coreTaskId);
		core.data = { ...core.data, threadId: "thr-build" };
		test.store.attachThread({
			taskId: task.id,
			threadId: "thr-build",
			presetName: "p",
			title: "t",
		});
		const warnings: string[] = [];

		await lifecycleHandlers({
			store: test.store,
			engine: () => test.engine,
			warn: (message) => warnings.push(message),
		}).idle("thr-build");

		expect(core.effectName).toBeNull();
		expect(warnings).toEqual([
			expect.stringContaining(
				"submit on idle thr-build: flow version 1 of project",
			),
		]);
	});

	it("waits for the project key before it reads the task", async () => {
		const { test, core, handlers } = await setup(KANBAN_SPEC, "building");
		let release = () => {};
		const held = test.engine.versions.serialize(
			test.project.id,
			() =>
				new Promise<void>((resolve) => {
					release = resolve;
				}),
		);
		const idle = handlers.idle("thr-build");
		core.counter += 1;

		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(core.effectName).toBeNull();
		release();
		await Promise.all([held, idle]);
		expect(core.effectName).toBe("built");
	});
});
