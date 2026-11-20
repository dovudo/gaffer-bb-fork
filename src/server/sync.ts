import type { BbPluginApi, PluginSettingsHandle } from "@get-bb/plugin-sdk";
import { createTask } from "../board/create.js";
import type { BoardPorts } from "../board/types.js";
import type { Store } from "../store/index.js";
import {
	fileKey,
	linearClient,
	realLinearHttp,
	type SYNC_SETTINGS,
	syncEnvPath,
	syncService,
} from "../sync/index.js";

// Sync boards (ADR 0073): Linear read with the key in ~/.config/gaffer-bb/sync.env (read at each call, never
// logged), suggestions decided into the board's ordinary backlog create. The board's ports are read when used.
export const syncWiring = (
	bb: BbPluginApi,
	store: Store,
	board: () => BoardPorts,
	settings: Pick<PluginSettingsHandle<typeof SYNC_SETTINGS>, "get">,
	warn: (message: string) => void,
) =>
	syncService({
		store,
		linear: linearClient(realLinearHttp, fileKey(syncEnvPath())),
		kv: bb.storage.kv,
		teamProjects: async () => (await settings.get()).syncLinearProjects ?? "",
		createTask: async (input) => {
			const detail = await createTask(board(), {
				tracker: input.projectId,
				title: input.title,
				description: input.description,
				priority: input.priority,
				labels: input.labels,
				status: "backlog",
			});

			return { id: detail.task.id, key: detail.task.key };
		},
		now: Date.now,
		warn,
		changed: () => board().changed(),
	});
