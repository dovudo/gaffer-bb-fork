import { refreshFlow } from "../flow/index.js";
import {
	type PinnedSpecs,
	type Registrar,
	sharedSerialize,
	type Versions,
} from "../versions/index.js";

// On globalThis: the newest load's registration builder, bound to that load's Ports (ADR 0017).
declare global {
	var gafferBbRegistrar: Registrar | undefined;
}

// Called by load under REGISTRY_KEY; from then on every refresh builds with this load's Ports.
export const setRegistrar = (registrar: Registrar): void => {
	globalThis.gafferBbRegistrar = registrar;
};

// Rebuilds the union with the current registrar and refreshFlow's the registered definition in place.
// The caller holds REGISTRY_KEY. An Engine of an older load refreshes through here too, so it can never
// install its own Ports or effects over the newest load's.
export const refreshCurrent = (): void => {
	const registrar = globalThis.gafferBbRegistrar;
	const definition = globalThis.gafferBbFlow?.definition;

	if (!registrar || !definition) {
		throw new Error("the flow is not defined yet");
	}

	const { stages, effects } = registrar();
	refreshFlow(definition, stages, effects);
};

// What build puts on the Engine: one resolver, the process-wide serializer, the current-registrar refresh.
export const engineVersions = (pinned: PinnedSpecs): Versions => ({
	pinned,
	serialize: sharedSerialize(),
	refresh: refreshCurrent,
});
