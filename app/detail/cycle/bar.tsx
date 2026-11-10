import type { CycleView } from "../../../src/board/ui.js";
import { progressPercent, progressText } from "../../../src/ui/index.js";

// A thin bar of the criteria passed. The numbers sit beside it, so the bar never carries the meaning alone.
export const ProgressBar = (props: { progress: CycleView["progress"] }) => {
	const text = progressText(props.progress);

	return (
		<div className="flex items-center gap-2">
			<div
				role="progressbar"
				aria-label="Criteria passed"
				aria-valuemin={0}
				aria-valuemax={props.progress.total}
				aria-valuenow={Math.min(props.progress.passed, props.progress.total)}
				aria-valuetext={text}
				className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
			>
				<div
					className="h-full rounded-full bg-emerald-500"
					style={{ width: `${progressPercent(props.progress)}%` }}
				/>
			</div>
			<span className="shrink-0 font-mono text-[11px] text-muted-foreground">
				{text}
			</span>
		</div>
	);
};
