import { ThreadLink } from "../../shared/index.js";

/** A `run wfr_…` reference: opens the thread that ran it, plain text when the thread is unknown. */
export const RunLink = (props: { runId: string; threadId: string | null }) => {
	return props.threadId ? (
		<ThreadLink threadId={props.threadId}>run {props.runId}</ThreadLink>
	) : (
		<span className="font-mono text-muted-foreground">run {props.runId}</span>
	);
};
