import { useState } from "react";
import { MarkdownBody } from "../../shared/index.js";
import type { ReviewRecord } from "./types.js";

/** Reports longer than this fold behind "show full report". */
const LONG_REPORT = 600;

const STATE_TEXT: Record<
	Exclude<ReviewRecord["report"]["state"], "ok">,
	string
> = {
	empty: "The run finished without a report.",
	run_failed: "The run failed before it reported.",
	unavailable: "The run's result could not be read.",
};

export const AgentReport = (props: { report: ReviewRecord["report"] }) => {
	const [open, setOpen] = useState(false);
	const { summary, error } = props.report;

	if (props.report.state !== "ok") {
		return (
			<div className="space-y-1 text-xs">
				<p
					className={
						props.report.state === "run_failed"
							? "text-destructive"
							: "text-muted-foreground"
					}
				>
					{summary.trim() || STATE_TEXT[props.report.state]}
				</p>
				{error && (
					<p className="font-mono text-[11px] text-muted-foreground">{error}</p>
				)}
			</div>
		);
	}

	const long = summary.length > LONG_REPORT;

	return (
		<div>
			<div className={long && !open ? "max-h-40 overflow-hidden" : undefined}>
				<MarkdownBody source={summary} />
			</div>
			{long && (
				<button
					type="button"
					className="mt-1 rounded text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					onClick={() => setOpen(!open)}
				>
					{open ? "hide full report" : "show full report"}
				</button>
			)}
		</div>
	);
};
