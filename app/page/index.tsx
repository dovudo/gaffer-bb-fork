import { type PluginNavPanelProps, useRpc } from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../src/board/index.js";
import { useRoute, useTrackers } from "../shared/index.js";
import { BoardPage } from "./board-page.js";

// Gaffer page: a top bar (project picker, list/board/activity toggle, filters), the list,
// board or activity feed, and the task detail beside it. The location lives in the nav
// subPath, so it survives reloads and back/forward.
export default function Page(props: PluginNavPanelProps) {
	const rpc = useRpc<typeof rpcContract>();
	const { trackers, error, reload } = useTrackers(rpc);
	const { route, tracker, view, go } = useRoute(props.subPath, trackers);

	return (
		<BoardPage
			key={tracker?.id ?? ""}
			route={route}
			view={view}
			tracker={tracker}
			trackers={trackers}
			loadError={error}
			reloadTrackers={reload}
			go={go}
		/>
	);
}
