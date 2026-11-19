import type { HermesCardData } from "../../../src/board/contract-hermes.js";
import { createQueryStore, type Rpc } from "../../shared/index.js";

// The Hermes card of a task, null for any other task (ADR 0071).
export const hermesStore = createQueryStore<Rpc, HermesCardData | null>({
	fetch: (rpc, key) => rpc.call("hermesGet", { key }),
});
