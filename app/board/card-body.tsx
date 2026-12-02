import type { BoardRow } from "../../src/board/ui.js";
import {
	effectErrorLine,
	formatTokens,
	queueLine,
	tokensNear,
	waitingLine,
} from "../../src/ui/index.js";
import {
	activateOnKey,
	ClampedText,
	PriorityIcon,
	type ProjectTag,
	ProjectTagChip,
	type SelectionProps,
	StatusText,
} from "../shared/index.js";

// The wait's end in the reader's time zone; an unreadable time is shown as it came.
const localTime = (iso: string) => {
	const at = new Date(iso);

	return Number.isNaN(at.getTime())
		? iso
		: at.toLocaleString([], {
				month: "short",
				day: "numeric",
				hour: "2-digit",
				minute: "2-digit",
			});
};

// The card's keyboard button. Its ::after covers the whole card, so a click anywhere opens
// it; the menu and the chips are positioned siblings that paint above the cover.
export const CardBody = (
	props: {
		row: BoardRow;
		// The project mark, on the "all projects" board only.
		tag?: ProjectTag | undefined;
		selected: boolean;
	} & Pick<SelectionProps, "onOpen">,
) => {
	const { row } = props;

	return (
		<button
			type="button"
			data-card={row.key}
			aria-current={props.selected || undefined}
			onClick={() => props.onOpen(row.key)}
			onKeyDown={activateOnKey(() => props.onOpen(row.key))}
			className="flex w-full cursor-[inherit] flex-col gap-1.5 rounded-sm text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			{/* pr-5 keeps room for the menu button laid over the end of this line. */}
			<span className="flex items-center gap-2 pr-5 font-mono text-[11px] text-muted-foreground">
				{props.tag && <ProjectTagChip tag={props.tag} />}
				<span>{row.key}</span>
				{row.ledger && row.ledger.attempt > 0 && (
					<span>#{row.ledger.attempt}</span>
				)}
				<StatusText stage={row.stage} />
				{row.tokens != null && (
					<span
						className={
							tokensNear(row.tokens, row.tokenLimit)
								? "text-amber-400"
								: undefined
						}
						title="Tokens used by the task's threads"
					>
						{formatTokens(row.tokens)}
						{row.tokenLimit != null && ` / ${formatTokens(row.tokenLimit)}`}
					</span>
				)}
				{row.stopping && <span className="text-amber-400">Stopping…</span>}
				<span className="ml-auto flex items-center">
					<PriorityIcon priority={row.priority} />
				</span>
			</span>
			<ClampedText text={row.title} clamp="line-clamp-2" inControl />
			{row.effectError && (
				<span role="alert" className="line-clamp-2 text-[12px] text-red-500">
					{effectErrorLine(row.effectError)}
				</span>
			)}
			{row.proposal && (
				<span className="line-clamp-2 text-[12px] text-amber-400">
					Proposal: {row.proposal.summary}
				</span>
			)}
			{row.waiting && (
				<span className="line-clamp-2 text-[12px] text-muted-foreground">
					{waitingLine(row.waiting, localTime)}
				</span>
			)}
			{row.machineLine && (
				<span className="line-clamp-2 text-[12px] text-muted-foreground">
					{row.machineLine}
				</span>
			)}
			{row.queue && (
				<span className="line-clamp-2 text-[12px] text-muted-foreground">
					{queueLine(row.queue)}
				</span>
			)}
			{row.blockedOn && (
				<span className="font-mono text-[11px] text-muted-foreground">
					waiting on: {row.blockedOn.join(", ")}
				</span>
			)}
		</button>
	);
};
