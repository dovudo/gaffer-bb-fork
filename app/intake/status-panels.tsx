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

// What a person can act on: bb's raw "HTTP 404: Project not found" means the bb project of the Gaffer project
// was deleted.
const failureText = (reason: string | null) => {
	if (reason === null) {
		return "No reason was recorded.";
	}

	return /\b404\b.*not found/i.test(reason)
		? `The bb project linked to this project no longer exists (${reason}). Start over and pick another project, or relink this one with: bb gaffer-bb project link --project <PREFIX> --bb-project <id>`
		: reason;
};

// The model could not start (no model, no machine, a failed copy): start over, try again or skip the interview.
export const StartFailed = (props: {
	reason: string | null;
	busy: boolean;
	onRetry: () => void;
	onSkip: () => void;
	// Throws the dead session away and goes back to the form, to pick another project or text.
	onStartOver: () => void;
}) => (
	<Panel tone="error">
		<div>
			<p className="font-medium">The interviewer could not start</p>
			<p className="mt-1 break-words text-xs text-muted-foreground">
				{failureText(props.reason)}
			</p>
		</div>
		<div className="flex flex-wrap gap-2">
			<Button tone="primary" disabled={props.busy} onClick={props.onStartOver}>
				Start over
			</Button>
			<Button loading={props.busy} onClick={props.onRetry}>
				Try again
			</Button>
			<Button disabled={props.busy} onClick={props.onSkip}>
				Skip interview
			</Button>
		</div>
	</Panel>
);
