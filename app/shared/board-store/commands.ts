import { ButtonId } from "../../../src/board/ui.js";
import type { StopTarget } from "../../actions/index.js";
import type { BoardRpc, BoardStore, VersionedCall } from "../types/index.js";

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
		create: (title: string) =>
			act(() =>
				rpc.call("create", {
					tracker: options.requireTracker(),
					title,
					status: "todo",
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
