import { activeWait, machineWaitLine } from "../engine/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

type Names = ReadonlyMap<string, string>;

// bb's machine names once per read of the board; none when bb cannot be read (ids are shown).
export const machineNames = async (ports: BoardPorts): Promise<Names> =>
	(await ports.hostNames?.().catch(() => null)) ?? new Map();

// The card's line while a task waits for its machine (ADR 0087): "ждёт сервер dov-server, 12 мин"; null while
// the stage runs again or the task does not wait.
export const machineLineOf = (
	ports: BoardPorts,
	names: Names,
	core: CoreTask | undefined,
) => {
	const wait = core && !core.effectName ? activeWait(core) : null;

	return wait
		? machineWaitLine(
				names.get(wait.hostId) ?? wait.hostId,
				wait,
				(ports.now ?? Date.now)(),
			)
		: null;
};
