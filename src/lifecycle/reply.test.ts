import { describe, expect, it, vi } from "vitest";
import { addUserComment } from "../board/comment.js";
import type { BoardPorts } from "../board/types.js";
import { CommentKind, LiveStatus } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { mirrorReply, REPLY_LIMIT } from "./reply.js";
import type { Lifecycle } from "./types.js";

const setup = (output: () => Promise<string | null>) => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "Fix it" });

	store.attachThread({
		taskId: task.id,
		threadId: "thr_1",
		presetName: "builder",
		title: "t",
		liveStatus: LiveStatus.Idle,
	});

	const send = vi.fn(async () => {});
	const publish = vi.fn();
	const ports = {
		store,
		threads: { send },
		changed: () => {},
		warn: () => {},
	} as unknown as BoardPorts;
	const lifecycle = {
		store,
		agents: { output },
		engine: () => null,
		warn: vi.fn(),
		publish,
	} as unknown as Lifecycle;
	const agentComments = () =>
		store
			.listComments(task.id)
			.filter((comment) => comment.kind === CommentKind.Agent);

	return { store, task, ports, lifecycle, send, publish, agentComments };
};

describe("the agent's answer to a person's comment", () => {
	it("is copied to the task's comments when the thread's turn ends, once", async () => {
		const world = setup(async () => "Nothing is needed from you today.");

		await addUserComment(world.ports, world.task, "what do you need?", true);
		expect(world.send).toHaveBeenCalledOnce();

		await mirrorReply(world.lifecycle, "thr_1");
		await mirrorReply(world.lifecycle, "thr_1");

		expect(world.agentComments()).toMatchObject([
			{ authorName: "thr_1", body: "Nothing is needed from you today." },
		]);
		expect(world.publish).toHaveBeenCalledWith("gaffer-task-status", {
			key: world.task.key,
			title: "Fix it",
			status: "reply",
		});
	});

	it("copies nothing for a turn no comment asked for", async () => {
		const world = setup(async () => "A report nobody asked for.");

		await mirrorReply(world.lifecycle, "thr_1");

		expect(world.agentComments()).toEqual([]);
		expect(world.publish).not.toHaveBeenCalled();
	});

	it("does not mark a reply when the comment was not sent to the agent", async () => {
		const world = setup(async () => "x");

		await addUserComment(world.ports, world.task, "a note for myself", false);
		await mirrorReply(world.lifecycle, "thr_1");

		expect(world.agentComments()).toEqual([]);
	});

	it("tells the person in the comments when the agent never got the comment", async () => {
		const world = setup(async () => "x");

		world.send.mockRejectedValueOnce(
			new Error("BbHttpError: HTTP 409: Thread is archived"),
		);
		await addUserComment(world.ports, world.task, "status?", true);
		await mirrorReply(world.lifecycle, "thr_1");

		const system = world.store
			.listComments(world.task.id)
			.filter((comment) => comment.kind === CommentKind.System);

		expect(system).toHaveLength(1);
		expect(system[0]?.body).toContain(
			"did not reach the agent (Thread is archived)",
		);
		expect(world.agentComments()).toEqual([]);
	});

	it("cuts a long answer and points to the thread", async () => {
		const world = setup(async () => "a".repeat(REPLY_LIMIT + 50));

		await addUserComment(world.ports, world.task, "tell me all", true);
		await mirrorReply(world.lifecycle, "thr_1");

		const [comment] = world.agentComments();

		expect(comment?.body.startsWith("a".repeat(REPLY_LIMIT))).toBe(true);
		expect(comment?.body).toContain("[cut: 50 more chars, see the thread]");
	});

	it("leaves a pointer to the thread when the answer cannot be read", async () => {
		const world = setup(async () => {
			throw new Error("bb is down");
		});

		await addUserComment(world.ports, world.task, "status?", true);
		await mirrorReply(world.lifecycle, "thr_1");

		expect(world.agentComments()[0]?.body).toContain("open thread thr_1");
		expect(world.lifecycle.warn).toHaveBeenCalled();
	});
});
