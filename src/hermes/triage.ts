import type { HermesDeps } from "./deps.js";
import { mirrorItems } from "./mirror.js";
import { obtainReview } from "./obtain.js";
import type { ReviewReader } from "./reader.js";
import { mirrored } from "./stage.js";
import { applyReview } from "./sync.js";
import { type HermesPart, HermesPhase } from "./triage-types.js";
import { Bucket, FailureKind, RunState } from "./types.js";

export const FAILED_RUN = "Разбор Hermes не удался";

// The Hermes half of the triage button: get a fresh review, mirror its open cards into the Hermes project and
// put every mirrored task where its card is. `part` is changed in place; `save` stores the run around it.
export const hermesTriage = async (
	deps: HermesDeps,
	reader: ReviewReader,
	part: HermesPart,
	save: () => Promise<void>,
) => {
	const finish = async (phase: HermesPhase, note: string | null) => {
		part.phase = phase;
		part.note = note;
		await save();
	};

	try {
		const got = await obtainReview(deps, reader);

		if (!got.ok) {
			const skip =
				got.failure.kind === FailureKind.Missing ||
				got.failure.kind === FailureKind.Old;

			return await finish(
				skip ? HermesPhase.Skipped : HermesPhase.Failed,
				got.failure.message,
			);
		}

		const { review, readAt } = got.value;

		if (review.run.state === RunState.Failed) {
			return await finish(
				HermesPhase.Failed,
				`${FAILED_RUN}: ${review.run.error ?? "без объяснения"}`,
			);
		}

		if (review.run.state === RunState.Running) {
			return await finish(HermesPhase.Failed, `${FAILED_RUN}: не дождались`);
		}

		const open = review.items.filter(mirrored);
		const { created } = await mirrorItems(deps, open);

		if (review.run.finishedAt !== null) {
			deps.store.setHermesMirroredAt(
				Math.max(deps.store.hermesMirroredAt() ?? 0, review.run.finishedAt),
			);
		}
		const engine = deps.engine();

		if (engine) {
			await applyReview(deps, engine, review, readAt);
		}

		part.waiting = open.filter(
			(item) => item.bucket === Bucket.WaitingForMe,
		).length;
		part.working = open.length - part.waiting;
		part.created = created;
		await finish(HermesPhase.Done, null);
	} catch (error) {
		await finish(
			HermesPhase.Failed,
			error instanceof Error ? error.message : String(error),
		);
	}
};
