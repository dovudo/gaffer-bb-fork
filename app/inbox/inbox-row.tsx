import type { InboxData } from "../../src/board/ui.js";
import {
	Button,
	ClampedText,
	PriorityIcon,
	RelativeTime,
} from "../shared/index.js";
import { LinearLink } from "./linear-link.js";

type Item = InboxData["items"][number];

// One suggestion: pick box, source badge, identifier (link), title, Linear state and priority, age, and the
// two decisions. «В бэклог» is off while the issue has no project to go to and none is picked.
export const InboxRow = (props: {
	item: Item;
	picked: boolean;
	onPick: (picked: boolean) => void;
	// The project picked in the header; null: the item's own.
	projectId: string | null;
	busy: boolean;
	onAccept: () => void;
	onDismiss: () => void;
}) => {
	const { item } = props;
	const lost = props.projectId === null && item.project === null;

	return (
		<li className="flex items-center gap-2 py-1 text-[13px]">
			<input
				type="checkbox"
				aria-label={`Выбрать ${item.identifier}`}
				checked={props.picked}
				onChange={(event) => props.onPick(event.target.checked)}
			/>
			<span className="rounded bg-indigo-500/10 px-1.5 text-[11px] text-indigo-400">
				Linear
			</span>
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
			<span className="text-[11px] text-muted-foreground">
				{item.stateName}
			</span>
			<PriorityIcon priority={item.priority} />
			<span className="w-16 text-right text-[11px] text-muted-foreground">
				<RelativeTime at={item.createdAt} />
			</span>
			<span className="w-14 font-mono text-[11px] text-muted-foreground">
				{item.project?.prefix ?? "—"}
			</span>
			<Button
				tone="success"
				disabled={props.busy || lost}
				title={lost ? "Выберите проект вверху" : undefined}
				onClick={props.onAccept}
			>
				В бэклог
			</Button>
			<Button tone="ghost" disabled={props.busy} onClick={props.onDismiss}>
				Не нужно
			</Button>
		</li>
	);
};
