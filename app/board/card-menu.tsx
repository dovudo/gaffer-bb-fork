import { useRef, useState } from "react";
import type { BoardRow } from "../../src/board/ui.js";
import { useOutsideClose, useOverlayEscape } from "../shared/index.js";
import { CardMenuPopup } from "./card-menu-popup.js";
import type { DangerFor, StopHandler } from "./types.js";

// The card's "⋯" menu: the same stop and danger actions as the detail panel. The handlers
// take the key, so the card passes the board's stable callbacks through and its memo holds.
// Escape and a click outside close it, so only one card's menu is open at a time.
export const CardMenu = (props: {
	row: BoardRow;
	onStop: StopHandler;
	danger: DangerFor;
}) => {
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const close = () => setOpen(false);

	useOverlayEscape(open, close);
	useOutsideClose(open, root, close);

	const { row } = props;
	const danger = props.danger(row.key);

	return (
		<div ref={root} className="relative">
			<button
				type="button"
				aria-label={`Actions for ${row.key}`}
				aria-haspopup="true"
				aria-expanded={open}
				title="Stop, release, set status, delete"
				onClick={() => setOpen(!open)}
				className="rounded px-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				⋯
			</button>
			{open && (
				<CardMenuPopup
					row={row}
					onStop={props.onStop}
					danger={danger}
					close={close}
				/>
			)}
		</div>
	);
};
