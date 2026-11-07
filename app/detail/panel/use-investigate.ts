import { useCallback } from "react";
import { ButtonId } from "../../../src/board/ui.js";
import type { Rpc } from "../../shared/index.js";
import type { Act } from "../task-actions/index.js";

type Navigation = (threadId: string) => void;

/** Opens or reuses the task's investigation thread; a failure shows in the banner. */
export const useInvestigate = (
	rpc: Rpc,
	act: Act,
	key: string,
	open: { current: () => Navigation },
) =>
	useCallback(async (): Promise<string | null> => {
		const { threadId } = await act(() =>
			rpc.call(ButtonId.Investigate, { key }),
		);

		open.current()(threadId);

		return null;
	}, [act, rpc, key, open]);
