import type { Effect, Flow } from "gaffer";
import type { BoardData } from "./types-data.js";

type Effects = Record<string, Effect<BoardData>>;

// On globalThis: the core keeps the first definition by reference for the whole process.
declare global {
	var gafferBbFlow:
		| { definition: Flow<BoardData>; effects: Effects }
		| undefined;
}

// Every effect of the registered flow runs the code of the newest load, so a plugin reload takes effect.
export const runThroughCurrent = (name: string, effect: Effect<BoardData>) => {
	effect.run = (context) => {
		const current = globalThis.gafferBbFlow?.effects[name];

		if (!current) {
			throw new Error(`effect ${name} has no implementation`);
		}

		return current.run(context);
	};
};

// Changes the registered definition in place: the core reads its stages and effects by reference on every call (ADR 0017).
// New effects are added as copies whose run goes through the newest load; queues stay as fixed at startCore.
// Additive: a stage or effect missing from `stages`/`effects` stays registered, as core tasks may still use it.
// `effects` become globalThis.gafferBbFlow.effects, so after load only refreshCurrent (newest load's Ports) calls it.
export const refreshFlow = (
	definition: Flow<BoardData>,
	stages: Flow<BoardData>["stages"],
	effects: Effects,
): void => {
	globalThis.gafferBbFlow = { definition, effects };
	Object.assign(definition.stages, stages);

	for (const [name, effect] of Object.entries(effects)) {
		if (!Object.hasOwn(definition.effects, name)) {
			definition.effects[name] = { ...effect };
			runThroughCurrent(name, definition.effects[name]);
		}
	}
};
