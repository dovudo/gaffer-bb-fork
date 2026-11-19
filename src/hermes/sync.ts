import type { Engine } from "../engine/index.js";
import type { HermesDeps } from "./deps.js";
import { holdsClosed } from "./hold.js";
import { itemOf, remember } from "./item.js";
import { coreStage, moveTask } from "./move.js";
import { targetStage } from "./stage.js";
import type { HermesReview } from "./types.js";

type SyncDeps = Pick<HermesDeps, "store" | "now" | "warn" | "changed">;

// Every mirrored task follows its card in a review read at `readAt` (Hermes is the truth, ADR 0071): the owner
// may have answered in the Hermes plugin or in Telegram. A card the review no longer lists is marked, not moved;
// a task closed in Gaffer stays closed until Hermes reports a new follow-up (holdsClosed).
export const applyReview = async (
	deps: SyncDeps,
	engine: Engine,
	review: HermesReview,
	readAt: number,
) => {
	const items = new Map(review.items.map((item) => [item.sessionId, item]));

	for (const link of deps.store.listHermes()) {
		const item = items.get(link.sessionId);

		if (!item) {
			if (!link.missing) {
				deps.store.setHermesMissing(link.sessionId, deps.now());
			}

			continue;
		}

		const kept = itemOf(link);

		if (!remember(deps, link, item, readAt)) {
			continue;
		}

		if (holdsClosed(await coreStage(engine, link.taskId), kept, item)) {
			continue;
		}

		const refused = await moveTask(engine, link.taskId, targetStage(item));

		if (refused) {
			deps.warn(`hermes ${link.sessionId}: ${refused}`);
		}
	}

	deps.changed();
};
