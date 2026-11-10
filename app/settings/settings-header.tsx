import type { ProjectSettings, SettingsIssue } from "../../src/board/ui.js";
import { Button } from "../shared/index.js";
import { HealthLine } from "./health-line.js";

const statusText = (data: ProjectSettings | null, error: string | null) => {
	if (data === null) {
		return error ?? "Loading…";
	}

	return data.configured
		? "Changes apply from the next launch."
		: "Not saved yet: saving, even unchanged, configures this project.";
};

// The title, Close, the project's health with Relink, the load status, and the invalid row's issue with the top issues.
export const SettingsHeader = (props: {
	trackerId: string;
	data: ProjectSettings | null;
	error: string | null;
	issues: readonly SettingsIssue[];
	close: () => void;
}) => {
	const issues = props.data?.issue
		? [props.data.issue, ...props.issues]
		: props.issues;

	return (
		<header className="flex flex-col gap-1">
			<div className="flex items-center gap-2">
				<h2 className="text-base font-semibold">Project settings</h2>
				<Button tone="ghost" className="ml-auto" onClick={props.close}>
					Close
				</Button>
			</div>
			<HealthLine trackerId={props.trackerId} />
			<p className="text-xs text-muted-foreground">
				{statusText(props.data, props.error)}
			</p>
			{issues.map((issue) => (
				<p
					key={`${issue.field}:${issue.message}`}
					className="text-xs text-destructive"
				>
					{issue.field === ""
						? issue.message
						: `${issue.field}: ${issue.message}`}
				</p>
			))}
		</header>
	);
};
