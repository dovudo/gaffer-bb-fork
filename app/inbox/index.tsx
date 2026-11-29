import { INBOX_TITLE, inboxSyncLine } from "../../src/ui/index.js";
import { Button, usePersistentState } from "../shared/index.js";
import { InboxBody } from "./inbox-body.js";
import { useBacklogReview } from "./use-backlog-review.js";
import { useInbox } from "./use-inbox.js";

export { BacklogReviewButton } from "./backlog-button.js";
export { InboxBody } from "./inbox-body.js";
export { LinearChip } from "./linear-link.js";

const isBoolean = (value: unknown): value is boolean =>
	typeof value === "boolean";

// Sync boards (ADR 0073): suggestions from Linear above the board and the list, one thin line collapsed by default
// with a count; «Синхронизировать» reads Linear now. Opened, the body scrolls on its own (InboxBody). Hidden when
// the server has no sync.
export const InboxSection = () => {
	const state = useInbox();
	const backlog = useBacklogReview();
	const [open, setOpen] = usePersistentState("inbox-open", false, isBoolean);
	const { inbox } = state;

	if (inbox === null) {
		return null;
	}

	return (
		<section
			aria-label={INBOX_TITLE}
			className={`border-b border-border px-3 ${open ? "pb-2" : ""}`}
		>
			<header className="flex h-9 items-center gap-2 text-xs">
				<button
					type="button"
					aria-expanded={open}
					className="flex items-center gap-1.5 font-medium"
					onClick={() => setOpen(!open)}
				>
					<span aria-hidden="true">{open ? "▾" : "▸"}</span>
					{INBOX_TITLE}
					<span className="rounded bg-muted px-1.5 text-[10px] text-muted-foreground">
						{inbox.items.length + (backlog.card?.rows.length ?? 0)}
					</span>
				</button>
				<span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
					{inboxSyncLine(inbox.last, inbox.running, Date.now())}
				</span>
				<Button
					loading={state.syncing || inbox.running}
					disabled={state.busy}
					onClick={() => void state.sync()}
				>
					Синхронизировать
				</Button>
			</header>
			{state.notice && (
				<p className="text-[12px] text-muted-foreground">{state.notice}</p>
			)}
			{open && <InboxBody inbox={inbox} state={state} backlog={backlog} />}
		</section>
	);
};
