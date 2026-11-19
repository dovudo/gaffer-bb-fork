import type { HermesLink } from "../store/index.js";
import type { ActResult } from "./act-types.js";
import type { HermesDeps } from "./deps.js";
import { itemOf } from "./item.js";
import { moveTask } from "./move.js";
import { targetStage } from "./stage.js";
import { Bucket, type HermesItem } from "./types.js";

export const NOT_HERMES = "Это не задача Hermes.";
export const LATER_MOVE =
	"Hermes принял, карточка переедет, когда Gaffer запустится.";

export const linkOf = (deps: HermesDeps, taskId: string) => {
	const link = deps.store.hermesByTask(taskId);
	const item = link ? itemOf(link) : null;

	return link && item ? { link, item } : null;
};

// After Hermes took an action: what it says of the card now is kept, newer than any review read before, and
// the task moves where the card belongs.
export const settleAct = async (
	deps: HermesDeps,
	link: HermesLink,
	item: HermesItem,
): Promise<ActResult> => {
	const at = deps.now();

	deps.store.setHermesActed(link.sessionId, at);
	deps.store.setHermesItem(link.sessionId, JSON.stringify(item), at);

	const engine = deps.engine();
	const refused = engine
		? await moveTask(engine, link.taskId, targetStage(item))
		: LATER_MOVE;

	deps.changed();

	return { ok: true, message: refused };
};

export const refusedAct = (
	deps: HermesDeps,
	link: HermesLink,
	message: string,
): ActResult => {
	deps.store.setHermesError(link.sessionId, message, deps.now());
	deps.changed();

	return { ok: false, message };
};

// «Ответить»: the picked options (`dN` → option index) or the owner's own text go into the Hermes session
// (`review-send … --confirm`); the task then waits for Hermes.
export const answer = async (
	deps: HermesDeps,
	taskId: string,
	choices: Readonly<Record<string, number>>,
	text: string | null,
): Promise<ActResult> => {
	const found = linkOf(deps, taskId);

	if (!found) {
		return { ok: false, message: NOT_HERMES };
	}

	const sent = await deps.client.send(found.link.sessionId, choices, text);

	return sent.ok
		? settleAct(deps, found.link, {
				...found.item,
				bucket: Bucket.HermesWorking,
				followUp: sent.value.followUp,
			})
		: refusedAct(deps, found.link, sent.failure.message);
};
