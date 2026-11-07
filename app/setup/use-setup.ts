import type { SetupState } from "../../src/board/ui.js";
import {
	createQueryStore,
	type QuerySnapshot,
	type Rpc,
	useQuery,
} from "../shared/index.js";

const setupStore = createQueryStore<Rpc, SetupState>({
	fetch: (rpc, trackerId) => rpc.call("setupState", { trackerId }),
});

// One module-level setupState query store, refetched on gaffer-changed; a null tracker fetches nothing.
export const useSetupState = (
	trackerId: string | null,
): QuerySnapshot<SetupState> => useQuery(setupStore, trackerId);
