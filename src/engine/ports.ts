import {
	noopPorts,
	type Ports,
	stopTaskThreads,
	storeProjects,
	taskSettings,
} from "../effects/index.js";
import { bindGit, realExec } from "../git/index.js";
import { fencedScripts, realScripts } from "../script/index.js";
import { CommentKind, type Store } from "../store/index.js";
import type { Host } from "./types.js";

// The effects' ports of one plugin load; moved unchanged from plugin.ts.
export const enginePorts = (host: Host, store: Store): Ports => ({
	...noopPorts,
	projects: storeProjects(store, host.sourcePath),
	git: bindGit(realExec),
	scripts: fencedScripts(realScripts, host.stopSignal),
	settings: taskSettings(store),
	agents: host.threads,
	store,
	threads: stopTaskThreads({ agents: host.threads, store }),
	comment: (taskId: string, body: string, author = "Gaffer") => {
		store.addComment({
			taskId,
			kind: CommentKind.System,
			authorName: author,
			body,
		});
	},
});
