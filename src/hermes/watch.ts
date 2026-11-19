import type { Engine } from "../engine/index.js";
import type { HermesDeps } from "./deps.js";
import type { ReviewReader } from "./reader.js";
import { applyReview } from "./sync.js";

// The sync on the projection pass (ADR 0071): nothing until a task is mirrored; then each new read of the review
// (at most one a minute) moves the mirrored tasks. A failing read is reported once until it changes.
export const hermesWatch = (deps: HermesDeps, reader: ReviewReader) => {
	let reported: string | null = null;

	return async (engine: Engine) => {
		if (deps.store.listHermes().length === 0) {
			return;
		}

		const read = await reader.read();

		if (!read.fresh) {
			return;
		}

		if (!read.outcome.ok) {
			if (reported !== read.outcome.failure.message) {
				reported = read.outcome.failure.message;
				deps.warn(`hermes sync: ${reported}`);
			}

			return;
		}

		reported = null;
		await applyReview(deps, engine, read.outcome.value, read.readAt);
	};
};
