import { brief } from "../briefer/index.js";
import { itemOf } from "../hermes/index.js";
import type { Ask, AskOf } from "../notify/index.js";
import { BriefState, type Store } from "../store/index.js";
import { readBody } from "../triage/index.js";
import { cardQuestion } from "../ui/card-question.js";
import { firstSentence } from "../ui/hermes-card.js";
import { hermesLine } from "../ui/hermes-line.js";
import { engineTaskOf } from "./engine-tasks.js";
import { firstQuestions } from "./question-counts.js";
import type { BoardPorts } from "./types.js";

// A stop of a task, as the projection pass or the digest sees it.
export type AskInput = {
	taskId: string;
	counter: number;
	stage: string;
	reason: string | null;
};

type AskStore = Pick<
	Store,
	"getBrief" | "hermesByTask" | "listOpenQuestions" | "listPendingProposals"
>;

const parsed = (body: string | null) => {
	try {
		const read = brief.safeParse(JSON.parse(body ?? "null"));

		return read.success ? read.data : null;
	} catch {
		return null;
	}
};

// The stop's own wording when it has no brief: the board card's one line (cardQuestion) without its mark.
const stopWording = (store: AskStore, input: AskInput): Ask => {
	const question = firstQuestions(
		store.listOpenQuestions().filter((item) => item.taskId === input.taskId),
	).get(input.taskId);
	const proposal = store
		.listPendingProposals()
		.find((row) => row.taskId === input.taskId);
	const summary = proposal ? readBody(proposal.body)?.summary : undefined;
	const line = cardQuestion({
		stage: input.stage,
		actions: [],
		ownerQuestion: question,
		stopReason: input.reason ?? undefined,
		proposal: summary ? { summary } : null,
	});

	return { question: line.replace(/^❓\s*/, ""), recommended: null, now: null };
};

// A mirrored Hermes card (ADR 0071): its board line, the default of its first decision and its recommendation.
const hermesAsk = (store: AskStore, taskId: string): Ask | null => {
	const link = store.hermesByTask(taskId);
	const item = link ? itemOf(link) : null;

	if (!item) {
		return null;
	}

	const main = item.decisions[0];

	return {
		question: hermesLine(item),
		recommended: main ? (main.options[main.defaultIndex] ?? null) : null,
		now: firstSentence(item.recommendation) || null,
	};
};

// What the owner is asked about a stop (ADR 0074): the ready brief of this stop, a Hermes card's own, else the
// stop's wording. Not final while the brief of this stop is queued or written, or not queued yet.
export const ownerAsk =
	(store: AskStore) =>
	(input: AskInput): AskOf => {
		const hermes = hermesAsk(store, input.taskId);

		if (hermes || store.hermesByTask(input.taskId)) {
			return { ask: hermes ?? stopWording(store, input), final: true };
		}

		const row = store.getBrief(input.taskId);
		const current = row?.counter === input.counter ? row : undefined;
		const body =
			current?.state === BriefState.Ready ? parsed(current.body) : null;

		if (body) {
			return {
				ask: {
					question: body.question,
					recommended: body.options[body.recommended]?.label ?? null,
					now: body.now,
				},
				final: true,
			};
		}

		return {
			ask: stopWording(store, input),
			final:
				current?.state === BriefState.Ready ||
				current?.state === BriefState.Failed,
		};
	};

// The ask of a task's current stop as the engine has it, for «Сводка»; null when the engine does not know it.
export const taskAsk = async (ports: BoardPorts, taskId: string) => {
	const core = await engineTaskOf(ports, taskId);

	return core
		? ownerAsk(ports.store)({
				taskId,
				counter: core.counter,
				stage: core.stageName,
				reason: core.data.reason ?? null,
			}).ask
		: null;
};
