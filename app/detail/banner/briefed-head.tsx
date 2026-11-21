// The top of the briefer's card: the header with how long the task waits, the goal, what happened, a muted line
// when the task looks stale, and the one question.
import { type OwnerBrief, waitedRu } from "../../../src/ui/index.js";
import { ClampedText } from "../../shared/index.js";

const LEAD = "font-medium text-muted-foreground";

export const BriefedHead = (props: {
	owner: OwnerBrief;
	since: number | null;
	// The header; a Hermes card says whose turn it is (ADR 0071).
	title?: string;
	// «Сейчас» uncut when the card cut it (a Hermes card); hover shows it whole.
	fullNow?: string;
}) => (
	<>
		<div className="flex items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wide text-amber-600">
			<span>{props.title ?? "Нужно ваше решение"}</span>
			{props.since !== null && (
				<span className="normal-case text-muted-foreground">
					{waitedRu(props.since, Date.now())}
				</span>
			)}
		</div>
		<div className="space-y-1">
			<p>
				<span className={LEAD}>Цель: </span>
				{props.owner.goal}
			</p>
			<p>
				<span className={LEAD}>Сейчас: </span>
				<ClampedText text={props.owner.now} full={props.fullNow} clamp="" />
			</p>
			{props.owner.stale && (
				<p className="text-xs text-muted-foreground">
					Похоже, задача устарела: {props.owner.staleReason}
				</p>
			)}
		</div>
		<p className="whitespace-pre-wrap font-medium">{props.owner.question}</p>
	</>
);
