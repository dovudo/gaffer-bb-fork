import { useCallback } from "react";
import type { WriteResult } from "../../../src/board/ui.js";
import { messageOf } from "../../shared/index.js";
import type { WriteOptions } from "../task-actions/index.js";
import { detailStore } from "./store.js";
import type { Human } from "./use-human.js";

/** A version conflict shows the task as it is now, with the conflict as the error. */
export const useWrite = (human: Human, key: string, version: number | null) =>
	useCallback(
		async (
			call: (key: string, version: number) => Promise<WriteResult>,
			options?: WriteOptions,
		): Promise<string | null> => {
			if (version === null) {
				return null;
			}

			const ticket = detailStore.begin(key);

			try {
				const result = await human(key, () => call(key, version));
				const message = result.ok ? null : result.conflict.message;

				detailStore.commit(
					ticket,
					result.detail,
					options?.inline ? null : message,
				);

				return message;
			} catch (cause) {
				if (!options?.inline) {
					detailStore.fail(ticket, cause);
				}

				return messageOf(cause);
			}
		},
		[human, key, version],
	);
