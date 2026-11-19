import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { openStore } from "../store/test-db.js";
import { itemOf, remember, titleOf } from "./item.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "HRM", name: "Hermes" });
	const task = store.createTask({ projectId: project.id, title: "old title" });
	const item = recordedReview().items[0];

	if (!item) {
		throw new Error("fixture has no item");
	}

	const link = store.linkHermes({
		sessionId: item.sessionId,
		taskId: task.id,
		item: "{}",
		now: 1,
	});

	return { store, task, item, link, deps: { store, now: () => 50 } };
};

describe("the stored card", () => {
	it("keeps what a review says and retitles the task", () => {
		const { store, task, item, link, deps } = setup();

		expect(itemOf(link)).toBeNull();
		expect(remember(deps, link, item, 10)).toBe(true);

		const kept = store.hermesByTask(task.id);

		expect(kept && itemOf(kept)?.sessionId).toBe(item.sessionId);
		expect(store.getTaskById(task.id)?.title).toBe(titleOf(item));
	});

	it("ignores a review read before the owner acted from Gaffer", () => {
		const { store, item, link, deps } = setup();

		store.setHermesActed(link.sessionId, 20);
		const acted = store.hermesBySession(link.sessionId);

		expect(acted && remember(deps, acted, item, 19)).toBe(false);
		expect(acted && remember(deps, acted, item, 20)).toBe(false);
		expect(acted && remember(deps, acted, item, 21)).toBe(true);
	});

	it("titles a card without a title by its goal, cut to 200", () => {
		const { item } = setup();

		expect(titleOf({ ...item, title: " " })).toBe(item.goal);
		expect(titleOf({ ...item, title: "x".repeat(300) })).toHaveLength(200);
	});
});
