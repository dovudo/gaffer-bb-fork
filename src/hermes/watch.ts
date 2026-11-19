import type { Engine } from "../engine/index.js";
import type { HermesDeps } from "./deps.js";
import { hermesOn, mirrorFresh } from "./fresh.js";
import type { ReviewReader } from "./reader.js";
import { applyReview } from "./sync.js";

// The sync on the projection pass (ADR 0071): nothing until a task is mirrored or the Hermes project exists; then
// each new read of the review (at most one a minute) adds the cards a newer finished review has waiting for the
// owner (mirrorFresh) and moves the mirrored tasks. A failing read is reported once until it changes.
export const hermesWatch = (deps: HermesDeps, reader: ReviewReader) => {
	let reported: string | null = null;

	return async (engine: Engine) => {
		if (deps.store.listHermes().length === 0 && !hermesOn(deps.store)) {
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
		await mirrorFresh(deps, read.outcome.value);
		await applyReview(deps, engine, read.outcome.value, read.readAt);
	};
};
