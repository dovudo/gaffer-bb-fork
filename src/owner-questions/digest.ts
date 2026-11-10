import type { Store } from "../store/index.js";

// The questions the digest is about (ADR 0057): unanswered and not blocking. A blocking question parked its task
// in an attention stage, which is announced by the stage's own notice, so it is not announced twice.
export const digestQuestions = (store: Pick<Store, "listOpenQuestions">) =>
	store
		.listOpenQuestions()
		.filter((item) => !item.blocking)
		.map((item) => ({ taskId: item.taskId, key: item.key }));
