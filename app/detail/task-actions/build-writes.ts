import { ButtonId } from "../../../src/board/ui.js";
import type { Rpc } from "../../shared/index.js";
import type { TaskActionHelpers, WriteOptions } from "./types.js";

const INLINE: WriteOptions = { inline: true };

export const buildWrites = (rpc: Rpc, helpers: TaskActionHelpers) => {
	const { write } = helpers;

	return {
		retry: () =>
			write(
				(key, version) => rpc.call(ButtonId.Retry, { key, version }),
				INLINE,
			),
		continueBudget: (limit: number) =>
			write((key) => rpc.call("continueBudget", { key, limit }), INLINE),
		resolveConflicts: () =>
			write(
				(key, version) => rpc.call(ButtonId.ResolveConflicts, { key, version }),
				INLINE,
			),
		rebuild: () =>
			write(
				(key, version) => rpc.call(ButtonId.Rebuild, { key, version }),
				INLINE,
			),
		cancel: () =>
			write(
				(key, version) => rpc.call(ButtonId.Cancel, { key, version }),
				INLINE,
			),
		markMerged: (force: boolean) =>
			write(
				(key, version) =>
					rpc.call(ButtonId.MarkMerged, { key, version, force }),
				INLINE,
			),
	};
};
