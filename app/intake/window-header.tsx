import type { Tracker } from "../../src/board/ui.js";
import type { IntakeView } from "../../src/intake/view.js";
import { Step } from "../../src/ui/index.js";
import { Button, ConfirmButton } from "../shared/index.js";

const CAPTION: Record<Step, string> = {
	[Step.Form]: "Describe it",
	[Step.Starting]: "Starting",
	[Step.Failed]: "Could not start",
	[Step.Interview]: "Interview",
	[Step.Review]: "Review the brief",
	[Step.Done]: "Approved",
	[Step.Gone]: "Discarded",
};

// Title, project and step on the left; on the right Discard (while an interview is live) and Close, which only
// hides the window: the interview keeps going and New task brings it back.
export const WindowHeader = (props: {
	step: Step;
	view: IntakeView | null;
	trackers: readonly Tracker[];
	busy: boolean;
	onDiscard: () => void;
	onClose: () => void;
}) => {
	const project = props.trackers.find(
		(item) => item.id === props.view?.tracker,
	);
	const live = props.step === Step.Starting || props.step === Step.Interview;

	return (
		<header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-2 text-xs">
			<h1 className="text-sm font-medium">New task</h1>
			{project && (
				<span className="text-muted-foreground">
					{project.prefix} · {project.projectName}
				</span>
			)}
			<span className="text-muted-foreground">· {CAPTION[props.step]}</span>
			{props.view?.model && (
				<span className="hidden text-muted-foreground sm:inline">
					· {props.view.model}
				</span>
			)}
			<div className="ml-auto flex items-center gap-1">
				{live && (
					<ConfirmButton
						confirm
						label="Discard interview"
						consequence="The interview and its draft brief are thrown away. This cannot be undone."
						tone="ghost"
						disabled={props.busy}
						onClick={props.onDiscard}
					/>
				)}
				<Button
					tone="ghost"
					aria-label="Close the window"
					title="Close. A running interview is kept; New task brings it back."
					onClick={props.onClose}
				>
					✕
				</Button>
			</div>
		</header>
	);
};
