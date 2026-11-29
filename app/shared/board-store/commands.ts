import { ButtonId } from "../../../src/board/ui.js";
import type { StopTarget } from "../../actions/index.js";
import type {
	BoardRpc,
	BoardStore,
	NewTask,
	VersionedCall,
} from "../types/index.js";

interface CommandOptions {
	rpc: BoardRpc;
	act: BoardStore["act"];
	versioned: (key: string, call: VersionedCall) => Promise<string | null>;
	requireTracker: () => string;
}

// The create and stop calls of a board.
export const createCommands = (options: CommandOptions) => {
	const { rpc, act, versioned } = options;

	return {
		// "all projects" is not a project: the form names one, else the server refuses it.
		create: (input: NewTask) =>
			act(() =>
				rpc.call("create", {
					tracker: input.tracker ?? options.requireTracker(),
					title: input.title,
					...(input.description ? { description: input.description } : {}),
					...(input.preset ? { preset: input.preset } : {}),
					status: input.start ? "todo" : "backlog",
				}),
			),
		stop: (key: string, to: StopTarget) =>
			versioned(key, (version) =>
				to === "canceled"
					? rpc.call(ButtonId.Cancel, { key, version })
					: rpc.call("stop", { key, version, to }),
			),
	};
};
