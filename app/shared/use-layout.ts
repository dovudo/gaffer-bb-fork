import type { BoardLayout } from "../../src/board/ui.js";
import { createQueryStore } from "./query-store/index.js";
import type { LayoutQuery, Rpc } from "./types/index.js";
import { useQuery } from "./use-query.js";

const layoutStore = createQueryStore<Rpc, BoardLayout>({
	fetch: (rpc, trackerId) => rpc.call("layout", { trackerId }),
});

// The active spec's layout: a query store over rpc.call("layout", { trackerId }), refetched on every
// `gaffer-changed` event; nothing is fetched while trackerId is null. `error` is the `Gaffer: <reason>` of
// an unreadable latest version; the store may still hold an older `layout`, which pageLayout then shows
// locked (ADR 0022).
export const useLayout = (trackerId: string | null): LayoutQuery => {
	const { value, error } = useQuery(layoutStore, trackerId);

	return { layout: value, error };
};
