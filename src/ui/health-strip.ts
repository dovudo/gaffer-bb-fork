// The board's one-line health strip and the same lines in `bb gaffer-bb status` (ADR 0076). Browser-safe.
import {
	CoreState,
	type EngineHealthView,
	type MachineHealth,
} from "../engine-health/types.js";
import { plural } from "../notify/plural.js";
import { clockTime } from "./decision-retry.js";

// Fewer lost calls an hour than this are noise: the strip says nothing about them.
export const DROPS_SHOWN = 5;

const nameOf = (machine: MachineHealth) =>
	machine.machineName ?? machine.machine;

const coreLine = (core: EngineHealthView["core"]): string | null => {
	if (core.state === CoreState.Ready) {
		return null;
	}

	if (core.state === CoreState.Stopped) {
		return "Движок остановлен";
	}

	if (core.nextAt !== null && core.attempt !== null) {
		return `Движок запускается (попытка ${core.attempt - 1}, следующая в ${clockTime(core.nextAt)})`;
	}

	return core.attempt !== null
		? `Движок запускается (попытка ${core.attempt})`
		: "Движок запускается";
};

const machineLine = (machine: MachineHealth): string | null => {
	if (machine.waiting > 0) {
		const tasks = `${machine.waiting} ${plural(machine.waiting, "задача ждёт", "задачи ждут", "задач ждут")}`;
		const since =
			machine.since === null ? "" : ` с ${clockTime(machine.since)}`;

		return `Машина проекта ${nameOf(machine)} недоступна${since} — ${tasks} связи, Gaffer повторит сам`;
	}

	return machine.drops >= DROPS_SHOWN
		? `Связь с ${nameOf(machine)} рвалась ${machine.drops} ${plural(machine.drops, "раз", "раза", "раз")} за час`
		: null;
};

// What is wrong, worst first; empty when all is well.
export const healthLines = (view: EngineHealthView): string[] =>
	[coreLine(view.core), ...view.machines.map(machineLine)].filter(
		(line): line is string => line !== null,
	);

// Whether something stops tasks now (the engine, a machine with waiting tasks), not only a shaky link.
export const healthBlocking = (view: EngineHealthView) =>
	view.core.state !== CoreState.Ready ||
	view.machines.some((machine) => machine.waiting > 0);
