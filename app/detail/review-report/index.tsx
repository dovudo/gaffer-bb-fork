// The stored review record at the top of Human review: the agent's report as
// Markdown, then changed files with diff links, verify results, and commits.

import { AgentReport } from "./agent-report.js";
import { Block } from "./block.js";
import { ChangedFiles } from "./files.js";
import type { ReviewRecord } from "./types.js";

export const ReviewReport = (props: { review: ReviewRecord }) => {
	const { report, packet } = props.review;

	return (
		<div className="space-y-3 text-xs">
			<Block title="Agent report">
				<AgentReport report={report} />
			</Block>
			{packet.files.length > 0 && (
				<Block
					title={`Changed files${packet.diffStat ? ` · ${packet.diffStat}` : ""}`}
				>
					<ChangedFiles files={packet.files} />
				</Block>
			)}
			{packet.verify.length > 0 && (
				<Block title="Verify">
					<ul className="space-y-0.5 font-mono">
						{packet.verify.map((check) => (
							<li
								key={check.name}
								className={check.ok ? "text-emerald-500" : "text-destructive"}
							>
								{check.ok
									? `pass ${check.name}`
									: `FAIL ${check.name}${check.detail ? `: ${check.detail}` : ""}`}
							</li>
						))}
					</ul>
				</Block>
			)}
			{packet.commits.length > 0 && (
				<Block title="Commits">
					<ul className="space-y-0.5 font-mono">
						{packet.commits.map((commit) => (
							<li key={commit} className="truncate">
								{commit}
							</li>
						))}
					</ul>
				</Block>
			)}
		</div>
	);
};
