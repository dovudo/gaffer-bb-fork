import type { Engine } from "../engine/index.js";
import type { HermesDeps } from "./deps.js";
import { remember } from "./item.js";
import { moveTask } from "./move.js";
import { targetStage } from "./stage.js";
import type { HermesReview } from "./types.js";

type SyncDeps = Pick<HermesDeps, "store" | "now" | "warn" | "changed">;

// Every mirrored task follows its card in a review read at `readAt` (Hermes is the truth, ADR 0071): the owner
// may have answered in the Hermes plugin or in Telegram. A card the review no longer lists is marked, not moved.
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

		if (!remember(deps, link, item, readAt)) {
			continue;
		}

		const refused = await moveTask(engine, link.taskId, targetStage(item));

		if (refused) {
			deps.warn(`hermes ${link.sessionId}: ${refused}`);
		}
	}

	deps.changed();
};
