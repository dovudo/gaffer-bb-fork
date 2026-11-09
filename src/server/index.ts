import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { boardMark, boardRealtime, registerBoard } from "../board/index.js";
import { registerCli } from "../cli/index.js";
import { pluginPlace } from "../core/index.js";
import { bindGit, realExec } from "../git/index.js";
import { registerRpc } from "../rpc/index.js";
import { createStore, migrations } from "../store/index.js";
import { bbThreads } from "../threads/index.js";
import { engineHost } from "./engine-host.js";
import { engineRef } from "./engine-ref.js";
import { registerEvents } from "./events.js";
import { PASS_INTERVAL_MS, registerService } from "./service.js";
import { sourcePathOf } from "./source-path.js";

const sleepFor = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

export const setupPlugin = (bb: BbPluginApi) => {
	const db = bb.storage.database();
	bb.storage.migrate(db, migrations);

	const store = createStore(db);
	const threads = bbThreads(bb);
	const { ref, current } = engineRef();
	const engine = engineHost(bb, store, threads);
	const publish = (channel: string, payload: unknown) =>
		bb.realtime.publish(channel, payload);
	const warn = (message: string) => bb.log.warn(message);
	const realtime = boardRealtime({
		mark: () => boardMark(db),
		publish,
		warn,
		intervalMs: PASS_INTERVAL_MS,
	});

	registerRpc(bb, current);
	registerBoard(bb, {
		store,
		engine: current,
		threads,
		git: bindGit(realExec),
		changed: realtime.changed,
		settled: realtime.settled,
		sleep: sleepFor,
		warn,
		sourcePath: sourcePathOf(bb),
	});
	registerCli(bb, { store, engine: current, threads });
	registerEvents(bb, store, current);
	registerService(bb, {
		...engine,
		place: pluginPlace(db.name),
		onEngine: (next) => {
			ref.engine = next;
		},
		watchBoard: realtime.run,
	});
};
