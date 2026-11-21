import { useState } from "react";
import { INBOX_TITLE, inboxSyncLine } from "../../src/ui/index.js";
import { Button, usePersistentState } from "../shared/index.js";
import { BacklogCard } from "./backlog-card.js";
import { InboxBar } from "./inbox-bar.js";
import { InboxRow } from "./inbox-row.js";
import { useBacklogReview } from "./use-backlog-review.js";
import { useInbox } from "./use-inbox.js";

export { BacklogReviewButton } from "./backlog-button.js";
export { LinearChip } from "./linear-link.js";

const isBoolean = (value: unknown): value is boolean =>
	typeof value === "boolean";

// Sync boards (ADR 0073): suggestions from Linear above the board and the list, one thin line collapsed by default
// with a count; «Синхронизировать» reads Linear now. Hidden when the server has no sync.
export const InboxSection = () => {
	const state = useInbox();
	const backlog = useBacklogReview();
	const [open, setOpen] = usePersistentState("inbox-open", false, isBoolean);
	const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
	const [projectId, setProjectId] = useState<string | null>(null);
	const { inbox } = state;

	const flagged = backlog.card?.rows.length ?? 0;

	if (inbox === null) {
		return null;
	}

	const pickedItems = inbox.items.filter((item) => picked.has(item.identifier));
	const pick = (identifier: string, on: boolean) =>
		setPicked((current) => {
			const next = new Set(current);

			on ? next.add(identifier) : next.delete(identifier);

			return next;
		});
	const clear = () => setPicked(new Set());

	return (
		<section
			aria-label={INBOX_TITLE}
			className={`border-b border-border px-4 ${open ? "pb-2" : ""}`}
		>
			<header className="flex h-7 items-center gap-2 text-xs">
				<button
					type="button"
					aria-expanded={open}
					className="flex items-center gap-1.5 font-medium"
					onClick={() => setOpen(!open)}
				>
					<span aria-hidden="true">{open ? "▾" : "▸"}</span>
					{INBOX_TITLE}
					<span className="rounded bg-muted px-1.5 text-[10px] text-muted-foreground">
						{inbox.items.length + flagged}
					</span>
				</button>
				<span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground">
					{inboxSyncLine(inbox.last, inbox.running, Date.now())}
				</span>
				<Button
					tone="ghost"
					className="h-6 px-2 shadow-none"
					loading={state.busy && inbox.running}
					disabled={state.busy}
					onClick={() => void state.sync()}
				>
					Синхронизировать
				</Button>
			</header>
			{state.notice && (
				<p className="text-[12px] text-muted-foreground">{state.notice}</p>
			)}
			{open && <BacklogCard state={backlog} />}
			{open && inbox.items.length > 0 && (
				<>
					<InboxBar
						inbox={inbox}
						state={state}
						picked={pickedItems}
						projectId={projectId}
						onProject={setProjectId}
						onDone={clear}
					/>
					<ul className="flex flex-col divide-y divide-border">
						{inbox.items.map((item) => (
							<InboxRow
								key={item.identifier}
								item={item}
								picked={picked.has(item.identifier)}
								onPick={(on) => pick(item.identifier, on)}
								projectId={projectId}
								busy={state.busy}
								onAccept={() => void state.accept([item.identifier], projectId)}
								onDismiss={() => void state.dismiss([item.identifier])}
							/>
						))}
					</ul>
				</>
			)}
		</section>
	);
};
