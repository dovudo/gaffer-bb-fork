// The evaluator loop of a task: the round, the criteria passed, what the evaluator asked for, the wait, and a
// plain sentence when the loop stopped it (ADR 0054). Absent for a task without a cycle.
import type { CycleView, LayoutAction } from "../../../src/board/ui.js";
import {
	cycleBadges,
	roundText,
	stopAdvice,
	stopSentence,
	waitIn,
	waitLine,
} from "../../../src/ui/index.js";
import { formatTime } from "../../shared/index.js";
import { Section } from "../section/index.js";
import { ProgressBar } from "./bar.js";
import { Sparkline } from "./spark.js";

const whenOf = (until: string) => {
	const at = Date.parse(until);

	return Number.isNaN(at)
		? until
		: `${formatTime(at)} (${waitIn(at, Date.now())})`;
};

export const CycleSection = (props: {
	cycle: CycleView | null | undefined;
	actions: readonly LayoutAction[];
}) => {
	const { cycle } = props;

	if (!cycle) {
		return null;
	}

	return (
		<Section title="Cycle">
			<div className="space-y-2 text-xs">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<p className="font-medium">{roundText(cycle)}</p>
					{cycleBadges(cycle).map((badge) => (
						<span
							key={badge.kind}
							className="rounded border border-amber-500/60 px-1.5 py-0.5 text-[11px] text-amber-600 dark:text-amber-400"
						>
							{badge.text}
						</span>
					))}
					<span className="flex-1" />
					<Sparkline history={cycle.history} total={cycle.progress.total} />
				</div>
				<ProgressBar progress={cycle.progress} />
				{cycle.waiting && cycle.waitUntil && (
					<p>{waitLine(whenOf(cycle.waitUntil), cycle.waitFor)}</p>
				)}
				{cycle.nextHint && (
					<details>
						<summary className="cursor-pointer select-none text-muted-foreground">
							Evaluator asked for
						</summary>
						<p className="mt-1 whitespace-pre-wrap">{cycle.nextHint}</p>
					</details>
				)}
				{cycle.stopReason && (
					<div className="space-y-1" role="status">
						<p className="font-medium">
							{stopSentence(cycle.stopReason, cycle)}
						</p>
						<p className="text-muted-foreground">
							{stopAdvice(cycle.stopReason, props.actions)}
						</p>
					</div>
				)}
			</div>
		</Section>
	);
};
