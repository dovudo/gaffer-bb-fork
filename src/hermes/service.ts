import { act } from "./act.js";
import type { HermesAct } from "./act-types.js";
import { answer } from "./answer.js";
import { cardOf } from "./card.js";
import type { HermesDeps } from "./deps.js";
import { reviewReader } from "./reader.js";
import { hermesTriage } from "./triage.js";
import type { HermesPart } from "./triage-types.js";
import { hermesWatch } from "./watch.js";

// Hermes inside Gaffer (ADR 0071): the triage half, the sync on the projection pass and the card's actions,
// over one review reader so `bb hermes review` is read at most once a minute.
export const hermesService = (deps: HermesDeps) => {
	const reader = reviewReader(deps.client, deps.now);

	return {
		watch: hermesWatch(deps, reader),
		triage: (part: HermesPart, save: () => Promise<void>) =>
			hermesTriage(deps, reader, part, save),
		card: (taskId: string) => cardOf(deps, taskId),
		answer: (
			taskId: string,
			choices: Readonly<Record<string, number>>,
			text: string | null,
		) => answer(deps, taskId, choices, text),
		act: (taskId: string, what: HermesAct) => act(deps, taskId, what),
		isHermesTask: (taskId: string) =>
			deps.store.hermesByTask(taskId) !== undefined,
	};
};

export type HermesService = ReturnType<typeof hermesService>;
