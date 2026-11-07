import { useMemo } from "react";
import type { Rpc } from "../../shared/index.js";
import type { PanelProps } from "./types.js";
import { useApprove } from "./use-approve.js";
import { useHuman } from "./use-human.js";
import { useMutate } from "./use-mutate.js";
import { useOutside } from "./use-outside.js";
import { useWrite } from "./use-write.js";

/** The write helpers the task actions are built from, bound to the task shown. */
export const useActionHelpers = (
	rpc: Rpc,
	props: PanelProps,
	key: string,
	version: number | null,
) => {
	const human = useHuman(props.act, props.markHuman);
	const mutate = useMutate(human);
	const write = useWrite(human, key, version);
	const approve = useApprove(props.approve);
	const { remove, investigate } = useOutside(
		rpc,
		props.act,
		human,
		key,
		version,
		props.onClose,
	);

	return useMemo(
		() => ({ mutate, write, approve, remove, investigate }),
		[mutate, write, approve, remove, investigate],
	);
};
