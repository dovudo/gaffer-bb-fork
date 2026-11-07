import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { useCallback, useContext } from "react";
import {
	GafferNavContext,
	type Rpc,
	useLatestRef,
} from "../../shared/index.js";
import type { Act } from "../task-actions/index.js";
import type { Human } from "./use-human.js";
import { useInvestigate } from "./use-investigate.js";
import { useRemove } from "./use-remove.js";

/**
 * Close and navigation are read when an action finishes, not when it starts: the page builds
 * onClose and the nav object anew on every render, so depending on them would rebuild every action.
 */
export const useOutside = (
	rpc: Rpc,
	act: Act,
	human: Human,
	key: string,
	version: number | null,
	onClose: () => void,
) => {
	const navigate = useBbNavigate();
	const nav = useContext(GafferNavContext);
	const outside = useLatestRef({ onClose, nav, navigate });
	const close = useCallback(() => outside.current.onClose(), [outside]);
	const open = useLatestRef(() => (threadId: string) => {
		if (nav) {
			nav.openThread(threadId);
		} else {
			navigate.toThread(threadId);
		}
	});
	const remove = useRemove(rpc, human, key, version, close);
	const investigate = useInvestigate(rpc, act, key, open);

	return { remove, investigate };
};
