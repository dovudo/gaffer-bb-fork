import type { QuestionViewData } from "../../../src/board/contract-questions.js";
import { createQueryStore, type Rpc } from "../../shared/index.js";

// A task's owner questions (ADR 0057), shared by the Questions section and the decision card.
export const questionStore = createQueryStore<Rpc, QuestionViewData[]>({
	fetch: (rpc, key) => rpc.call("questionList", { key }),
});
