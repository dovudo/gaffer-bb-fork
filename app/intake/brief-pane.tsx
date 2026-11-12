import type { ReactNode } from "react";
import type { Tracker } from "../../src/board/ui.js";
import type { Brief } from "../../src/intake/types.js";
import type { IntakeView } from "../../src/intake/view.js";
import { MAX_QUESTIONS, Step } from "../../src/ui/index.js";
import { BriefEditor } from "./brief-editor.js";
import { Block } from "./fields.js";
import type { IntakeState } from "./use-intake.js";

const Shell = (props: { caption: string; children: ReactNode }) => (
	<aside
		aria-label="Brief"
		className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border"
	>
		<div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
			<h2 className="text-sm font-medium">Brief</h2>
			<span className="text-[11px] text-muted-foreground">{props.caption}</span>
		</div>
		{props.children}
	</aside>
);

const Placeholder = (props: { children: ReactNode }) => (
	<p className="rounded-md border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
		{props.children}
	</p>
);

// Before the brief is proposed: what the person wrote, how far the interview is, and what will appear.
const Empty = (props: { view: IntakeView | null; previous: Brief | null }) => (
	<div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 text-xs">
		{props.view && (
			<div className="flex flex-col gap-1">
				<span className="font-medium">Your request</span>
				<p className="whitespace-pre-wrap text-muted-foreground">
					{props.view.text}
				</p>
			</div>
		)}
		<Block title="Goal">
			<Placeholder>
				Written once the interviewer knows the outcome you want.
			</Placeholder>
		</Block>
		<Block title="Done when">
			<Placeholder>
				Checkable criteria, each with how it is verified on the real system.
			</Placeholder>
		</Block>
		<Block title="Stays with you">
			<Placeholder>
				Deploys, messages to people, spending, deleting.
			</Placeholder>
		</Block>
		{props.view && props.view.asked > 0 && (
			<p className="text-muted-foreground">
				{props.view.asked} of up to {MAX_QUESTIONS} questions asked.
			</p>
		)}
		{props.previous && (
			<p className="text-muted-foreground">
				Previous version: “{props.previous.title}”. It is replaced when the
				interviewer proposes again.
			</p>
		)}
		<p className="mt-auto text-muted-foreground">
			Nothing is created until you approve the brief.
		</p>
	</div>
);

// The right column: the empty brief while the interview runs, the editable brief to review.
export const BriefPane = (props: {
	step: Step;
	view: IntakeView | null;
	intake: IntakeState;
	trackers: readonly Tracker[];
}) => {
	const { view } = props;

	if (props.step === Step.Review && view?.brief) {
		return (
			<Shell caption="Ready to review">
				<BriefEditor
					key={JSON.stringify(view.brief)}
					brief={view.brief}
					intake={props.intake}
					trackers={props.trackers}
					interviewProject={view.tracker}
				/>
			</Shell>
		);
	}

	return (
		<Shell
			caption={
				props.step === Step.Interview || props.step === Step.Starting
					? "Fills in as you talk"
					: "Empty"
			}
		>
			<Empty view={view} previous={view?.brief ?? null} />
		</Shell>
	);
};
