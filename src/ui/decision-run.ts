// What the decision card's «Ответить» does with a submission (ADR 0074), lifted out of the card so the owner's
// answer, «Принять все рекомендации» and a decision by an owner rule (ADR 0077) run the same steps. The answer is
// stored first; when it only waits for the next round and the stage offers one, that round starts now with the
// answer as its change request, so the person does not have to press a second button.
import { answerNote, type Submission, SubmitCall } from "./decision-submit.js";

export type Submitted = { refused: string | null; note: string | null };

// How a submission reaches the task: a stage action by name (the refusal or null), an owner question's answer.
export type DecisionPort = {
	effect: (name: string, comment?: string) => Promise<string | null>;
	answer: (
		questionId: number,
		text: string,
	) => Promise<{ delivery: "live" | "resumed" | "next_round" }>;
};

export const runSubmission = async (
	port: DecisionPort,
	sent: Submission,
): Promise<Submitted> => {
	if (sent.call === SubmitCall.Effect) {
		return {
			refused: await port.effect(sent.effect, sent.comment),
			note: null,
		};
	}

	const reply = await port.answer(sent.questionId, sent.text);

	if (reply.delivery !== "next_round" || !sent.next) {
		return { refused: null, note: answerNote(reply.delivery, false) };
	}

	// The server's note (why it was not resumed) does not matter once the round starts.
	const refused = await port.effect(sent.next.effect, sent.next.comment);

	return refused
		? {
				refused: `Ответ сохранён, но новый раунд не начался: ${refused}`,
				note: null,
			}
		: { refused: null, note: answerNote(reply.delivery, true) };
};
