import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardRow } from "../../src/board/ui.js";
import { detachedActions } from "../detail/index.js";
import type { Board } from "./types.js";

// «Поправить курс»: the owner's words as a comment on the task; the comment RPC hands it to the task's live agent
// thread (src/board/comment.ts), or says on the task that it did not reach the agent.
export const useSteer = (row: BoardRow, board: Board) => {
	const rpc = useRpc<typeof rpcContract>();
	const [writing, setWriting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const send = async (text: string) => {
		const actions = detachedActions(rpc, board, row.key, row.version);
		const refused = await actions.comment(text);

		setError(refused);
		setWriting(refused !== null);

		return refused === null;
	};

	return { writing, setWriting, error, send };
};
