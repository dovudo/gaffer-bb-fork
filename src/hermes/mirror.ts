import type { Project } from "../store/index.js";
import type { HermesDeps } from "./deps.js";
import { titleOf } from "./item.js";
import { HERMES_LABEL, hermesProject } from "./project.js";
import { mirrored } from "./stage.js";
import type { HermesItem } from "./types.js";

const descriptionOf = (item: HermesItem) =>
	[
		item.goal.trim(),
		`Сессия Hermes ${item.sessionId} (${item.source}, профиль ${item.profile}).`,
	]
		.filter((line) => line !== "")
		.join("\n\n");

// One Gaffer task per Hermes session (ADR 0071): a card seen before keeps its task, a new one gets a task in
// the Hermes project, labelled `hermes`. Only cards waiting for the owner or with Hermes at work are mirrored.
export const mirrorItems = async (
	deps: HermesDeps,
	items: readonly HermesItem[],
) => {
	let project: Project | null = null;
	let created = 0;

	for (const item of items.filter(mirrored)) {
		const link = deps.store.hermesBySession(item.sessionId);

		// A card seen before is updated by applyReview, which compares it with the kept one first.
		if (link) {
			continue;
		}

		const engine = deps.engine();

		if (!engine) {
			throw new Error(
				"Gaffer is starting; Hermes tasks come with the next run",
			);
		}

		project ??= await hermesProject(deps.store, engine);

		const task = await deps.createTask({
			tracker: project.id,
			title: titleOf(item),
			description: descriptionOf(item),
			labels: [HERMES_LABEL],
		});

		deps.store.linkHermes({
			sessionId: item.sessionId,
			taskId: task.id,
			item: JSON.stringify(item),
			now: deps.now(),
		});
		created += 1;
	}

	return { created };
};
