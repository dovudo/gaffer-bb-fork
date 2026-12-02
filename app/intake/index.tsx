import { useRef, useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { Step, skipTaskDraft } from "../../src/ui/index.js";
import { createTask } from "../page/create-task.js";
import type { BoardStore } from "../shared/index.js";
import { messageOf } from "../shared/index.js";
import { BriefPane } from "./brief-pane.js";
import { ChatColumn } from "./chat-column.js";
import { DonePanel } from "./done-panel.js";
import { StartForm } from "./start-form.js";
import { StartFailed, Starting } from "./status-panels.js";
import { useIntake } from "./use-intake.js";
import { useNarrow } from "./use-narrow.js";
import { WindowHeader } from "./window-header.js";

const NARROW_PX = 760;

// The New task window (ADR 0051), over the whole work area: one field to describe the task, then the interview
// on the left (60%) and the brief on the right (40%); one column under 760 px. Skip interview creates a backlog
// task with no contract, as the old New task form did.
export const IntakeWindow = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	store: BoardStore;
	openTask: (key: string | null) => void;
	onClose: () => void;
}) => {
	const intake = useIntake();
	const { view, step } = intake;
	const root = useRef<HTMLElement>(null);
	const narrow = useNarrow(root, NARROW_PX);
	const [skipping, setSkipping] = useState(false);
	const [skipError, setSkipError] = useState<string | null>(null);

	const skip = async (
		tracker: string,
		text: string,
		preset: string | null,
		dead?: () => Promise<unknown>,
	) => {
		setSkipping(true);
		setSkipError(null);

		try {
			await createTask(
				props.store,
				props.openTask,
			)({
				tracker,
				...skipTaskDraft(text),
				start: false,
				...(preset === null ? {} : { preset }),
			});
			await dead?.();
			intake.forget();
			props.onClose();
		} catch (cause) {
			setSkipError(messageOf(cause));
		} finally {
			setSkipping(false);
		}
	};

	const left = () => {
		if (view === null) {
			return null;
		}

		if (step === Step.Starting) {
			return <Starting />;
		}

		if (step === Step.Failed) {
			return (
				<StartFailed
					reason={view.error}
					busy={intake.busy === "start" || skipping}
					onRetry={() => void intake.retry(view)}
					onStartOver={() => void intake.discard()}
					onSkip={() =>
						void skip(view.tracker, view.text, view.preset, intake.discard)
					}
				/>
			);
		}

		return view.threadId === null ? null : (
			<ChatColumn
				intake={intake}
				threadId={view.threadId}
				readOnly={step === Step.Review}
			/>
		);
	};

	return (
		<section
			ref={root}
			aria-label="New task"
			className="flex min-h-0 min-w-0 flex-1 flex-col bg-background"
		>
			<WindowHeader
				step={step}
				view={view}
				trackers={props.trackers}
				busy={intake.busy !== null}
				onDiscard={() => void intake.discard()}
				onClose={() => {
					// A dead session is not worth coming back to: closing the window drops it.
					if (step === Step.Failed) {
						void intake.discard();
					}

					props.onClose();
				}}
			/>
			{intake.error && step !== Step.Form && (
				<p
					role="alert"
					className="border-b border-border px-4 py-1.5 text-xs text-destructive"
				>
					{intake.error}
				</p>
			)}
			{intake.loading ? (
				<p role="status" className="p-6 text-sm text-muted-foreground">
					Loading the interview…
				</p>
			) : step === Step.Form || step === Step.Gone ? (
				<div className="min-h-0 flex-1 overflow-y-auto">
					<StartForm
						tracker={props.tracker}
						trackers={props.trackers}
						busy={intake.busy === "start" ? "start" : skipping ? "skip" : null}
						error={skipError ?? intake.error}
						onStart={(tracker, text, preset) =>
							void intake.start(tracker, text, preset)
						}
						onSkip={(tracker, text, preset) => void skip(tracker, text, preset)}
					/>
				</div>
			) : step === Step.Done && view ? (
				<div className="min-h-0 flex-1 overflow-y-auto">
					<DonePanel
						view={view}
						onOpen={(key) => {
							props.openTask(key);
							intake.forget();
							props.onClose();
						}}
						onAnother={intake.forget}
					/>
				</div>
			) : (
				<div
					className={`min-h-0 flex-1 gap-4 p-4 ${
						step === Step.Review
							? "mx-auto flex w-full max-w-3xl flex-col"
							: narrow
								? "flex flex-col overflow-y-auto"
								: "grid grid-cols-[3fr_2fr]"
					}`}
				>
					{step !== Step.Review && (
						<div
							className={
								narrow
									? "flex h-[32rem] shrink-0 flex-col"
									: "flex min-h-0 flex-col"
							}
						>
							{left()}
						</div>
					)}
					<div
						className={
							narrow ? "flex shrink-0 flex-col" : "flex min-h-0 flex-col"
						}
					>
						<BriefPane
							step={step}
							view={view}
							intake={intake}
							trackers={props.trackers}
						/>
					</div>
				</div>
			)}
		</section>
	);
};
