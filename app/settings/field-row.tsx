import type { ReactNode } from "react";
import type { SettingsIssue } from "../../src/board/ui.js";

// A form field under its label, with its issues under it; the control carries the label as aria-label.
export const FieldRow = (props: {
	label: string;
	issues: readonly SettingsIssue[];
	children: ReactNode;
}) => (
	<div className="flex max-w-2xl flex-col gap-1 text-xs">
		<span className="text-muted-foreground">{props.label}</span>
		{props.children}
		{props.issues.map((issue) => (
			<span
				key={`${issue.field}:${issue.message}`}
				className="text-destructive"
			>
				{issue.message}
			</span>
		))}
	</div>
);
