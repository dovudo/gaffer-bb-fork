import type { BoardLayout, TaskDetail } from "../../../src/board/ui.js";
import {
	laneOfStage,
	type NowWho,
	nowLine,
	queueLine,
	waitIn,
} from "../../../src/ui/index.js";
import { formatTime } from "../../shared/index.js";

const TONE: Readonly<Record<NowWho, string>> = {
	gaffer: "border-emerald-500/40 bg-emerald-500/5",
	you: "border-amber-400/60 bg-amber-400/10",
	idle: "border-border bg-muted/30",
};

const DOT: Readonly<Record<NowWho, string>> = {
	gaffer: "bg-emerald-500 animate-pulse",
	you: "bg-amber-400",
	idle: "bg-muted-foreground/50",
};

const whenOf = (until: string) => {
	const at = Date.parse(until);

	return Number.isNaN(at)
		? until
		: `${formatTime(at)} (${waitIn(at, Date.now())})`;
};

/** The one sentence under the title: what happens to the task now and whether the person must act. */
export const NowBanner = (props: {
	detail: TaskDetail;
	layout: BoardLayout | null;
}) => {
	const { detail, layout } = props;
	const line = nowLine({
		lane: layout ? laneOfStage(layout, detail.stage) : undefined,
		stageTitle: detail.stageTitle,
		blockedBy: detail.task.blockedBy,
		stopping: detail.stopping,
		failed: Boolean(detail.effectError),
		queueReason: detail.queue ? queueLine(detail.queue) : null,
		cycle: detail.cycle ?? null,
		waiting: detail.waiting
			? { until: whenOf(detail.waiting.until), waitFor: detail.waiting.waitFor }
			: null,
	});

	if (line === null) {
		return null;
	}

	return (
		<p
			className={`flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs ${TONE[line.who]}`}
		>
			<span
				aria-hidden="true"
				className={`mt-1 size-1.5 shrink-0 rounded-full ${DOT[line.who]}`}
			/>
			<span>{line.text}</span>
		</p>
	);
};
