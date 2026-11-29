import { useState } from "react";
import type { InboxData } from "../../src/board/ui.js";
import { inboxTarget } from "../../src/ui/index.js";
import { BacklogCard } from "./backlog-card.js";
import { InboxBar } from "./inbox-bar.js";
import { InboxRow } from "./inbox-row.js";
import type { BacklogReviewState } from "./use-backlog-review.js";
import type { InboxState } from "./use-inbox.js";
import { usePicked } from "./use-picked.js";

// The Inbox's content (ADR 0073) in its own scroll area: the backlog review card, the bulk bar (stuck to the top
// while the rows scroll) and the suggestions. Capped at 45vh in the strip above the board; `fill` takes the
// parent's height instead, for a view of its own.
export const InboxBody = (props: {
	inbox: InboxData;
	state: InboxState;
	backlog: BacklogReviewState;
	fill?: boolean;
}) => {
	const { inbox, state } = props;
	const { picked, pick, clear } = usePicked();
	const [projectId, setProjectId] = useState<string | null>(null);
	const pickedItems = inbox.items.filter((item) => picked.has(item.identifier));

	return (
		<div
			className={`overflow-y-auto overscroll-contain ${props.fill ? "h-full min-h-0" : "max-h-[45vh]"}`}
		>
			<BacklogCard state={props.backlog} />
			{inbox.items.length === 0 ? (
				<p className="py-2 text-[12px] text-muted-foreground">
					Из Linear ничего не ждёт решения.
				</p>
			) : (
				<div className="sticky top-0 z-10 border-b border-border bg-background">
					<InboxBar
						inbox={inbox}
						state={state}
						picked={pickedItems}
						projectId={projectId}
						onProject={setProjectId}
						onDone={clear}
					/>
				</div>
			)}
			<ul className="flex flex-col divide-y divide-border">
				{inbox.items.map((item) => (
					<InboxRow
						key={item.identifier}
						item={item}
						picked={picked.has(item.identifier)}
						onPick={(on) => pick(item.identifier, on)}
						target={inboxTarget(item, projectId, inbox.projects)}
						busy={state.busy}
						onAccept={() => void state.accept([item.identifier], projectId)}
						onDismiss={() => void state.dismiss([item.identifier])}
					/>
				))}
			</ul>
		</div>
	);
};
