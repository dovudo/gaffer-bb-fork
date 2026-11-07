import { ButtonId } from "../../src/board/ui.js";
import type { DangerHandlers } from "../actions/index.js";
import type { BoardRpc, Versioned } from "./types/index.js";

// The Danger menu's recovery calls for one card.
export const createDanger = (
	rpc: BoardRpc,
	key: string,
	versioned: Versioned,
): DangerHandlers => ({
	onRelease: () =>
		versioned(key, (version) => rpc.call(ButtonId.Release, { key, version })),
	onSetStatus: (status) =>
		versioned(key, (version) =>
			rpc.call("setStatus", { key, version, status, force: true }),
		),
	onDelete: (force) =>
		versioned(key, (version) => rpc.call("delete", { key, version, force })),
});
