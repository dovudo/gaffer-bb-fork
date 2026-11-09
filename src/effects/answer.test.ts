import { describe, expect, it } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { characterize, RICH_BASE } from "../../test/fakes/characterize.js";
import { CommentKind } from "../store/index.js";
import { answerEffect } from "./answer.js";

describe("answer", () => {
	it("hands the newest user comment to the builder and goes back to building", async () => {
		const { ports, store, task } = fakeAgentPorts();
		store.addComment({
			taskId: task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "old",
		});
		store.addComment({
			taskId: task.id,
			kind: CommentKind.Agent,
			authorName: "agent",
			body: "not an answer",
		});
		store.addComment({
			taskId: task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "Use the staging key",
		});

		const result = await characterize(
			answerEffect(ports, { stage: "building" }),
			{ ...RICH_BASE, taskId: task.id },
		);

		expect(result.goto).toBe("building");
		expect(result.steps).toEqual([]);
		expect(result.data).toMatchObject({
			reason: "answer to your question: Use the staging key",
			question: null,
			threadId: "old-thread",
			attempts: 2,
		});
	});
});
