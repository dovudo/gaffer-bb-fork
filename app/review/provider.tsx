import { useRpc } from "@get-bb/plugin-sdk/app";
import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardRow } from "../../src/board/ui.js";
import { stageEffect } from "../detail/banner/submit-decision.js";
import { detachedActions } from "../detail/detached-actions.js";
import { type BoardStore, messageOf } from "../shared/index.js";

// Runs one of a Review card's two answers (ADR 0082): the stage's own action, through its board control for a
// built-in one, else runAction. Null when it went through, else the refusal.
export type Verdict = (
	row: BoardRow,
	effect: string,
	comment?: string,
) => Promise<string | null>;

const VerdictContext = createContext<Verdict | null>(null);

export const ReviewVerdictProvider = (props: {
	board: Pick<BoardStore, "act" | "markHuman" | "approve">;
	children: ReactNode;
}) => {
	const rpc = useRpc<typeof rpcContract>();
	const { board } = props;
	const verdict = useMemo<Verdict>(
		() => async (row, effect, comment) => {
			try {
				const actions = detachedActions(rpc, board, row.key, row.version);

				return await stageEffect(actions, row.actions)(effect, comment);
			} catch (cause) {
				return messageOf(cause);
			}
		},
		[rpc, board],
	);

	return (
		<VerdictContext.Provider value={verdict}>
			{props.children}
		</VerdictContext.Provider>
	);
};

// Null outside the provider: the card then shows the marks without the buttons.
export const useVerdict = () => useContext(VerdictContext);
