import type { Flow } from "gaffer";
import type { Core } from "../core/index.js";
import { type BoardData, defineFlow } from "../flow/index.js";
import type { Store } from "../store/index.js";
import {
	pinnedSpecs,
	REGISTRY_KEY,
	sharedSerialize,
} from "../versions/index.js";
import { outageState } from "./outage.js";
import { engineCoreOf } from "./port.js";
import { enginePorts } from "./ports.js";
import { routedGit } from "./pr-watch-git.js";
import { reconcileAll } from "./reconcile-all.js";
import { registration } from "./register.js";
import { engineVersions, setRegistrar } from "./registrar.js";
import type { Engine, Host } from "./types.js";

// `load` defines the flow before the core starts, as the core wants; `build` makes the engine once the core is ready.
export const enginePlugin = (
	host: Host,
	store: Store,
	loadCore: () => Promise<Core>,
) => {
	let flow: Flow<BoardData> | null = null;
	const ports = enginePorts(host, store);
	const pinned = pinnedSpecs(store);

	// Under REGISTRY_KEY, so an apply of an older instance finishes first and this load owns refreshes after it.
	const load = async () => {
		const core = await loadCore();

		await sharedSerialize()(REGISTRY_KEY, async () => {
			const registrar = () => registration(ports, pinned, host.warn);
			setRegistrar(registrar);
			const { stages, effects } = registrar();
			flow = defineFlow(core, stages, effects);
		});

		return core;
	};

	// Reconciles leftover migration intents before the engine is handed out (ADR 0021).
	const build = async (): Promise<Engine> => {
		if (!flow) {
			throw new Error("the flow is not defined yet");
		}

		const engine: Engine = {
			core: engineCoreOf(await loadCore()),
			flow,
			store,
			versions: engineVersions(pinned),
			publish: host.publish,
			onError: (error) => host.warn(`engine: ${String(error)}`),
			wake: { now: Date.now },
			outages: outageState(),
			now: host.queue?.now ?? Date.now,
			...(host.observer ? { observer: host.observer } : {}),
			...(host.mirror ? { mirror: host.mirror } : {}),
			...(host.machines ? { machines: host.machines } : {}),
			...(host.queue
				? {
						queue: {
							config: host.queue.config,
							...(host.queue.health ? { health: host.queue.health } : {}),
							now: host.queue.now ?? Date.now,
						},
					}
				: {}),
			...(host.prWatch
				? {
						prWatch: {
							config: host.prWatch.config,
							git: routedGit(ports),
							now: host.prWatch.now ?? Date.now,
						},
					}
				: {}),
		};
		await reconcileAll(engine);

		return engine;
	};

	return { load, build };
};
