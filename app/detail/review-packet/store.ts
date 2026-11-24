import type { ReviewDecision } from "../../../src/board/ui.js";
import { createQueryStore, type Rpc } from "../../shared/index.js";

// The decision packet of a Review task (ADR 0084); null for any other task.
export const reviewDecisionStore = createQueryStore<Rpc, ReviewDecision | null>(
	{ fetch: (rpc, key) => rpc.call("reviewDecision", { key }) },
);
