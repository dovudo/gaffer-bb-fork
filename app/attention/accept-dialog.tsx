import { useEffect, useRef } from "react";
import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { ACCEPT_ALL } from "../../src/ui/index.js";
import { type BoardStore, useOverlayEscape } from "../shared/index.js";
import { AcceptFoot } from "./accept-foot.js";
import { AcceptHead } from "./accept-head.js";
import { AcceptHeld } from "./accept-held.js";
import { AcceptReady } from "./accept-ready.js";
import { splitItems } from "./bulk.js";
import { Phase } from "./types.js";
import { useAccept } from "./use-accept.js";

const DIALOG =
	"flex max-h-[calc(100vh-8rem)] w-[32rem] max-w-full flex-col gap-3 overflow-y-auto rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg";

// «Принять все рекомендации» (ADR 0091): a short «Уверены?» over the tasks it will run, one line each, and the ones
// it leaves to the owner with the reason. Escape cancels: the countdown while it runs, else the dialog; a run
// under way is not closed.
export const AcceptDialog = (props: {
	rows: readonly BoardRow[];
	board: BoardStore;
	layout: BoardLayout | null;
	onClose: () => void;
}) => {
	const accept = useAccept(props.rows, props.board, props.layout);
	const { ready, held } = splitItems(accept.items ?? []);
	const safe = useRef<HTMLButtonElement>(null);
	const close = accept.phase === Phase.Run ? undefined : props.onClose;

	// The safe button takes the focus whenever the buttons change.
	// biome-ignore lint/correctness/useExhaustiveDependencies: refocused on each phase, whose buttons differ
	useEffect(() => safe.current?.focus(), [accept.phase]);
	useOverlayEscape(true, () =>
		accept.phase === Phase.Wait ? accept.cancel() : close?.(),
	);

	return (
		<div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-24">
			<section
				role="dialog"
				aria-modal="true"
				aria-label={ACCEPT_ALL}
				className={DIALOG}
			>
				<AcceptHead accept={accept} count={ready.length} />
				<AcceptReady items={ready} accept={accept} onOpen={close} />
				<AcceptHeld items={held} onOpen={close} />
				<AcceptFoot
					accept={accept}
					count={ready.length}
					safe={safe}
					onClose={props.onClose}
				/>
			</section>
		</div>
	);
};
