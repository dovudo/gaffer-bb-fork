import { useState } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import { formatTokens, newLimitIssue } from "../../../src/ui/index.js";
import { Button, CONTROL, ErrorLine } from "../../shared/index.js";
import { Section } from "../section/index.js";
import { useTaskActions } from "../task-actions/index.js";

type Usage = NonNullable<TaskDetail["tokenUsage"]>;

// Token use by thread, and for a task the budget stopped, a box to continue under a higher limit.
export const TokensSection = (props: { usage: Usage }) => {
	const { usage } = props;
	const actions = useTaskActions();
	const [text, setText] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	if (usage.total === 0 && usage.limit === null) {
		return null;
	}

	const send = async () => {
		const issue = newLimitIssue(text, usage.total);

		setError(issue);

		if (issue !== null) {
			return;
		}

		setBusy(true);

		try {
			setError(await actions.continueBudget(Number(text.trim())));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Section title="Tokens">
			<p className="text-xs">
				<span className="font-mono">{formatTokens(usage.total)}</span>
				{usage.limit !== null && (
					<span className="text-muted-foreground">
						{" "}
						of {formatTokens(usage.limit)}
					</span>
				)}
			</p>
			<ul className="mt-2 space-y-1 text-xs">
				{usage.threads.map((thread) => (
					<li key={thread.threadId} className="flex gap-3">
						<span
							className="min-w-0 flex-1 truncate"
							title={`${thread.title} · ${thread.preset}`}
						>
							{thread.title} · {thread.preset}
						</span>
						<span className="font-mono text-muted-foreground">
							{thread.tokens === null ? "-" : formatTokens(thread.tokens)}
						</span>
					</li>
				))}
			</ul>
			{usage.stoppedByBudget && (
				<form
					className="mt-3 space-y-1"
					onSubmit={(event) => {
						event.preventDefault();

						if (!busy) {
							void send();
						}
					}}
				>
					<div className="flex flex-wrap items-center gap-2 text-xs">
						<input
							className={`w-32 font-mono ${CONTROL}`}
							inputMode="numeric"
							placeholder="New limit"
							aria-label="New token limit"
							value={text}
							onChange={(event) => setText(event.target.value)}
						/>
						<Button type="submit" tone="primary" loading={busy}>
							Continue with new limit
						</Button>
					</div>
					<ErrorLine message={error} />
				</form>
			)}
		</Section>
	);
};
