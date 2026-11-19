import { type ActResult, HermesAct } from "./act-types.js";
import { linkOf, NOT_HERMES, refusedAct, settleAct } from "./answer.js";
import type { HermesDeps } from "./deps.js";
import { CloseAct } from "./types.js";

const CLOSES: Partial<Record<HermesAct, CloseAct>> = {
	[HermesAct.Done]: CloseAct.Done,
	[HermesAct.Dismiss]: CloseAct.Dismiss,
	[HermesAct.Snooze]: CloseAct.Snooze,
};

export const CLOSED_HERE =
	"Hermes уже не показывает эту карточку; задача закрыта только в Gaffer.";
export const RECHECKING =
	"Hermes перепроверяет задачу; карточка обновится сама.";
export const OPENED = "Сессия Hermes открыта в BB.";

// "⋯" of a Hermes card: open the session in BB, have Hermes re-check the card, or close it as Hermes' own
// buttons do («Сделано», «Не нужно», «Отложить» for 12 h); the task follows what Hermes says of the card.
export const act = async (
	deps: HermesDeps,
	taskId: string,
	what: HermesAct,
): Promise<ActResult> => {
	const found = linkOf(deps, taskId);

	if (!found) {
		return { ok: false, message: NOT_HERMES };
	}

	const { link, item } = found;
	const close = CLOSES[what];

	if (close) {
		const closed = await deps.client.close(link.sessionId, close);

		if (closed.ok) {
			return settleAct(deps, link, closed.value);
		}

		// A card the review dropped cannot be closed in Hermes; done or not needed still closes the task here.
		if (link.missing && close !== CloseAct.Snooze) {
			const settled = await settleAct(deps, link, {
				...item,
				resolved: close === CloseAct.Done,
				dismissed: close === CloseAct.Dismiss,
			});

			return { ok: settled.ok, message: settled.message ?? CLOSED_HERE };
		}

		return refusedAct(deps, link, closed.failure.message);
	}

	const done =
		what === HermesAct.Open
			? await deps.client.open(link.sessionId, item.profile)
			: await deps.client.recheck(link.sessionId);

	if (!done.ok) {
		return refusedAct(deps, link, done.failure.message);
	}

	deps.store.setHermesError(link.sessionId, null, deps.now());
	deps.changed();

	return {
		ok: true,
		message: what === HermesAct.Open ? OPENED : RECHECKING,
	};
};
