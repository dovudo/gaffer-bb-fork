import { activeWait, machineWaitLine } from "../engine/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { BoardPorts } from "./types.js";

type Names = ReadonlyMap<string, string>;

// bb's machine names once per read of the board; none when bb cannot be read (ids are shown).
export const machineNames = async (ports: BoardPorts): Promise<Names> =>
	(await ports.hostNames?.().catch(() => null)) ?? new Map();

// The line of a task whose step waits behind another task's on the same machine (ADR 0088).
const lockLine = (ports: BoardPorts, core: CoreTask) => {
	const holder = ports.locks?.waitingOf(core.data.taskId)?.holder;

	if (!holder) {
		return null;
	}

	return holder.step === "install"
		? `ждёт очереди на машине: идёт установка ${holder.key}`
		: `ждёт очереди на проверку: идёт ${holder.key}`;
};

// The card's line while a task waits for its machine (ADR 0087): "ждёт сервер build-server, 12 мин", or for the
// machine's lock (ADR 0088): "ждёт очереди на проверку: идёт TP-33"; null otherwise.
export const machineLineOf = (
	ports: BoardPorts,
	names: Names,
	core: CoreTask | undefined,
) => {
	const wait = core && !core.effectName ? activeWait(core) : null;

	if (core && !wait) {
		return lockLine(ports, core);
	}

	return wait
		? machineWaitLine(
				names.get(wait.hostId) ?? wait.hostId,
				wait,
				(ports.now ?? Date.now)(),
			)
		: null;
};
