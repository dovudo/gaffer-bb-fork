import { useCallback } from "react";
import { messageOf, type Rpc } from "../../shared/index.js";
import type { Human } from "./use-human.js";

/** Deletes the task and closes the panel; a refusal comes back as the message. */
export const useRemove = (
	rpc: Rpc,
	human: Human,
	key: string,
	version: number | null,
	close: () => void,
) =>
	useCallback(
		async (force: boolean): Promise<string | null> => {
			if (version === null) {
				return null;
			}

			try {
				const result = await human(key, () =>
					rpc.call("delete", { key, version, force }),
				);

				if (!result.ok) {
					return result.conflict.message;
				}

				close();

				return null;
			} catch (cause) {
				return messageOf(cause);
			}
		},
		[human, rpc, key, version, close],
	);
