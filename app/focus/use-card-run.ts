import { useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardRow } from "../../src/board/ui.js";
import { type Submission, submission } from "../../src/ui/index.js";
import {
	detachedActions,
	stageEffect,
	submitDecision,
} from "../detail/index.js";
import { useVerdict } from "../review/index.js";
import { AskSource, askSourceOf } from "./ask-of.js";
import type { Board, CardModel, Step } from "./types.js";

const GONE = "Такого варианта больше нет: открой задачу.";
const NEEDS_TEXT = "Этот вариант идёт с указанием: напиши его ниже.";

// The card's two writes, by the paths the panel and «Принять все рекомендации» use: `choose` runs option `index`
// (with `text` for one that takes it), `instruct` hands the owner's text to the task's agent — a Review task's send
// back, the decision card's answer box, else a comment that reaches the live agent thread.
export const useCardRun = (row: BoardRow, model: CardModel, board: Board) => {
	const rpc = useRpc<typeof rpcContract>();
	const verdict = useVerdict();
	const source = askSourceOf(row, model);
	const actions = () =>
		detachedActions(rpc, board, row.key, model.detail.task.version);
	const send = async (sent: Submission) =>
		(
			await submitDecision(
				rpc,
				stageEffect(actions(), model.detail.actions),
				sent,
			)
		).refused;

	const choose = async (index: number, text = ""): Step => {
		if (source === AskSource.Review && row.review && verdict) {
			const effect = index === 0 ? row.review.accept : row.review.back;

			return verdict(row, effect, text === "" ? undefined : text);
		}

		if (source === AskSource.Accept && model.accept) {
			return model.accept.answer(index);
		}

		const option = model.decision?.options[index];

		if (!model.decision || !option) {
			return GONE;
		}

		const sent = submission(model.decision, option.id, text);

		return sent ? send(sent) : NEEDS_TEXT;
	};

	const instruct = async (text: string): Step => {
		if (row.review && verdict) {
			return verdict(row, row.review.back, text);
		}

		const sent = model.decision ? submission(model.decision, null, text) : null;

		return sent ? send(sent) : actions().comment(text);
	};

	return { choose, instruct };
};
