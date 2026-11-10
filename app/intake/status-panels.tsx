import type { ReactNode } from "react";
import { Button } from "../shared/index.js";

const Panel = (props: { children: ReactNode; tone?: "error" }) => (
	<div
		role={props.tone === "error" ? "alert" : "status"}
		className={`flex min-h-0 flex-1 flex-col items-start justify-center gap-3 rounded-lg border p-6 text-sm ${props.tone === "error" ? "border-destructive/40 bg-destructive/5" : "border-border"}`}
	>
		{props.children}
	</div>
);

// The interviewer is being started: a copy of the repository is made and the model is launched.
export const Starting = () => (
	<Panel>
		<span
			aria-hidden
			className="size-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent"
		/>
		<div>
			<p className="font-medium">Starting the interviewer…</p>
			<p className="mt-1 text-xs text-muted-foreground">
				It gets a private read-only copy of the project, then reads it before
				asking anything. This can take a minute.
			</p>
		</div>
	</Panel>
);

// The model could not start (no model, no machine, a failed copy): try again or skip the interview.
export const StartFailed = (props: {
	reason: string | null;
	busy: boolean;
	onRetry: () => void;
	onSkip: () => void;
}) => (
	<Panel tone="error">
		<div>
			<p className="font-medium">The interviewer could not start</p>
			<p className="mt-1 break-words text-xs text-muted-foreground">
				{props.reason ?? "No reason was recorded."}
			</p>
		</div>
		<div className="flex gap-2">
			<Button tone="primary" loading={props.busy} onClick={props.onRetry}>
				Try again
			</Button>
			<Button disabled={props.busy} onClick={props.onSkip}>
				Skip interview
			</Button>
		</div>
	</Panel>
);
