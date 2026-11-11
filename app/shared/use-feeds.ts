import type {
	ActivityEvent,
	Attention,
	FlowStats,
} from "../../src/board/ui.js";
import { createQueryStore } from "./query-store/index.js";
import type { Rpc } from "./types/index.js";
import { useQuery } from "./use-query.js";

// Read-only values refetched on every `gaffer-changed` event through the query store.
// Each has one key ("all", or the tracker of the feed).
const activityStore = createQueryStore<Rpc, ActivityEvent[]>({
	fetch: (rpc, trackerId) => rpc.call("activity", { trackerId }),
});
const attentionStore = createQueryStore<Rpc, Attention>({
	fetch: (rpc) => rpc.call("attention", {}),
});
const flowStore = createQueryStore<Rpc, FlowStats>({
	fetch: (rpc, trackerId) => rpc.call("flowStats", { trackerId }),
});
const ALL = "all";

// Activity feed of one tracker, newest first; fetches only while enabled.
export const useActivity = (trackerId: string | null, enabled: boolean) => {
	const { value, error } = useQuery(activityStore, enabled ? trackerId : null);

	return { events: value, error };
};

// Needs-human and review counts across all trackers.
export const useAttention = () => {
	const { value, error } = useQuery(attentionStore, ALL);

	return { attention: value, error };
};

// Flow numbers of one tracker over the default window (ADR 0061); a read that fails shows nothing.
export const useFlowQuery = (trackerId: string | null) =>
	useQuery(flowStore, trackerId).value;
