import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { loadModules } from "../core/index.js";
import type { Plans } from "../effects/index.js";
import { enginePlugin, type Host, type Observer } from "../engine/index.js";
import type { HostCall } from "../remote/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import { sourceHostsOf, sourcePathOf } from "./source-path.js";

// The engine's host: bb's publish, projects and the run-time loaded core.
export const engineHost = (
	bb: BbPluginApi,
	store: Store,
	threads: Threads,
	hostCall?: HostCall,
	observer?: Observer,
	plans?: Plans,
	prWatch?: Host["prWatch"],
	queue?: Host["queue"],
	mirror?: Host["mirror"],
	reviewers?: Host["reviewers"],
	machines?: Host["machines"],
	locks?: Host["locks"],
	detached?: Host["detached"],
) => {
	const modules = async () => {
		const source = await bb.sdk.plugins.getSource({ pluginId: bb.pluginId });

		return loadModules(source.resolved.replace(/^path:/, ""));
	};
	// Replaced by each service start, so a later start is not fenced by an earlier stop.
	let stopSignal = new AbortController().signal;
	const { load, build } = enginePlugin(
		{
			threads,
			publish: (channel, payload) => bb.realtime.publish(channel, payload),
			warn: (message) => bb.log.warn(message),
			sourcePath: sourcePathOf(bb),
			sourceHosts: sourceHostsOf(bb),
			stopSignal: () => stopSignal,
			...(hostCall ? { hostCall } : {}),
			...(observer ? { observer } : {}),
			...(plans ? { plans } : {}),
			...(prWatch ? { prWatch } : {}),
			...(queue ? { queue } : {}),
			...(mirror ? { mirror } : {}),
			...(reviewers ? { reviewers } : {}),
			...(machines ? { machines } : {}),
			...(locks ? { locks } : {}),
			...(detached ? { detached } : {}),
		},
		store,
		async () => (await modules()).core,
	);

	return {
		load,
		build,
		postgres: async () => (await modules()).Postgres,
		started: (signal: AbortSignal) => {
			stopSignal = signal;
		},
	};
};
