import { useState } from "react";
import type { InboxData } from "../../src/board/ui.js";
import { ClampedText, PriorityIcon, RelativeTime } from "../shared/index.js";
import { InboxActions } from "./inbox-actions.js";
import { InboxDescription, InboxTargetChip } from "./inbox-detail.js";
import { LinearLink } from "./linear-link.js";

type Item = InboxData["items"][number];

// One suggestion: pick box, «▸» for the description, identifier (link), title, Linear state, priority, age,
// where «В бэклог» puts it (`target`, the project's prefix; null: none yet), and the actions.
export const InboxRow = (props: {
	item: Item;
	picked: boolean;
	onPick: (picked: boolean) => void;
	target: string | null;
	busy: boolean;
	onAccept: () => void;
	onDismiss: () => void;
}) => {
	const { item } = props;
	const [open, setOpen] = useState(false);

	return (
		<li className="flex flex-col py-1 text-[13px]">
			<div className="flex min-w-0 items-center gap-2">
				<input
					type="checkbox"
					aria-label={`Выбрать ${item.identifier}`}
					checked={props.picked}
					onChange={(event) => props.onPick(event.target.checked)}
				/>
				<button
					type="button"
					aria-expanded={open}
					aria-label={`Описание ${item.identifier}`}
					className="w-4 text-muted-foreground hover:text-foreground"
					onClick={() => setOpen(!open)}
				>
					{open ? "▾" : "▸"}
				</button>
				<LinearLink
					url={item.url}
					className="font-mono text-[11px] text-sky-400 hover:underline"
				>
					{item.identifier}
				</LinearLink>
				<ClampedText
					text={item.title}
					clamp="truncate"
					className="min-w-0 flex-1"
				/>
				<span className="shrink-0 text-[11px] text-muted-foreground">
					{item.stateName}
				</span>
				<PriorityIcon priority={item.priority} />
				<span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground">
					<RelativeTime at={item.createdAt} />
				</span>
				<InboxTargetChip target={props.target} teamKey={item.teamKey} />
				<InboxActions
					url={item.url}
					target={props.target}
					busy={props.busy}
					onAccept={props.onAccept}
					onDismiss={props.onDismiss}
				/>
			</div>
			{open && <InboxDescription description={item.description} />}
		</li>
	);
};
