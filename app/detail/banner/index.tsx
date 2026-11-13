// The Needs-human banner: why gaffer stopped, and the fixes as buttons.
import { explainStop, reasonParts } from "../../../src/ui/index.js";
import { MarkdownBody, StatusIcon, ThreadLink } from "../../shared/index.js";
import { BannerButtons } from "./buttons.js";
import { Explanation } from "./explanation.js";
import { RunLink } from "./run-link.js";
import type { BannerFacts } from "./types.js";
import { useRun } from "./use-run.js";

export const NeedsHumanBanner = (
	props: BannerFacts & {
		/** The pinned stage's column icon and title (detail.stageIcon, detail.stageTitle). */
		stageIcon: string;
		stageTitle: string;
		reason: string | null;
		/** The last attempt's thread and run, from history so it outlives the ledger row. */
		thread?: { threadId: string | null; runId: string | null } | null;
	},
) => {
	const { busy, error, run } = useRun();
	const stop = props.reason ? explainStop(props.reason) : null;

	return (
		<div className="mx-4 mb-3 space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
			<div className="flex items-center gap-2 font-medium text-destructive">
				<StatusIcon icon={props.stageIcon} title={props.stageTitle} />
				{stop?.title ?? "Gaffer stopped and needs you"}
			</div>
			{stop ? (
				<div className="space-y-1">
					{reasonParts(stop.body).map((line) => (
						<MarkdownBody key={line} source={line} />
					))}
				</div>
			) : (
				<p className="text-muted-foreground">The reason was not recorded.</p>
			)}
			{props.thread?.threadId && (
				<div className="flex flex-wrap gap-x-3">
					<ThreadLink threadId={props.thread.threadId}>
						Open the thread
					</ThreadLink>
					{props.thread.runId && (
						<RunLink
							runId={props.thread.runId}
							threadId={props.thread.threadId}
						/>
					)}
				</div>
			)}
			<Explanation {...props} />
			<BannerButtons facts={props} busy={busy} run={run} />
			{error && <p className="text-xs text-destructive">{error}</p>}
		</div>
	);
};
