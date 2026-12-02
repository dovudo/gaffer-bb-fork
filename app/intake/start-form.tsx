import { useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import {
	newTaskProject,
	noNewTasks,
	pickable,
	pickerOption,
} from "../../src/ui/index.js";
import { LAST_PROJECT_KEY } from "../page/create-task.js";
import {
	Button,
	CONTROL,
	readPersisted,
	writePersisted,
} from "../shared/index.js";
import { RunChoices } from "./run-choices.js";
import { useNewTaskOptions } from "./use-new-task-options.js";

const isText = (value: unknown): value is string => typeof value === "string";

// The first screen: one field to describe the task, the project, Start. Enter adds a line (Cmd/Ctrl+Enter
// starts); nothing here creates a task except the separate Skip interview link, which Enter never reaches.
export const StartForm = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	busy: "start" | "skip" | null;
	error: string | null;
	// `preset`: the task's own preset (ADR 0092); null runs on the project's.
	onStart: (tracker: string, text: string, preset: string | null) => void;
	onSkip: (tracker: string, text: string, preset: string | null) => void;
}) => {
	const all = isAllTracker(props.tracker.id);
	const [project, setProject] = useState(() =>
		all
			? (newTaskProject(
					props.trackers,
					readPersisted(LAST_PROJECT_KEY, null, isText),
				)?.id ?? "")
			: props.tracker.id,
	);
	const [text, setText] = useState("");
	const [preset, setPreset] = useState<string | null>(null);
	const choices = useNewTaskOptions(project);
	const chosen = props.trackers.find((item) => item.id === project);
	const blocked = chosen !== undefined && noNewTasks(chosen) !== null;
	const ready =
		project !== "" && text.trim() !== "" && props.busy === null && !blocked;

	const start = () => {
		if (ready) {
			writePersisted(LAST_PROJECT_KEY, project);
			props.onStart(project, text.trim(), preset);
		}
	};

	return (
		<form
			aria-label="Describe the task"
			className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-10"
			onSubmit={(event) => {
				event.preventDefault();
				start();
			}}
		>
			<div>
				<h2 className="text-base font-medium">What should get done?</h2>
				<p className="mt-1 text-xs text-muted-foreground">
					A strong model reads the project, asks a few questions and proposes
					what counts as done. You approve it before anything is created.
				</p>
			</div>
			{all && (
				<label className="flex flex-col gap-1 text-xs">
					Project
					<select
						required
						value={project}
						onChange={(event) => setProject(event.target.value)}
						className={CONTROL}
					>
						<option value="" disabled>
							Pick a project
						</option>
						{pickable(props.trackers)
							.map(pickerOption)
							.map((option) => (
								<option
									key={option.value}
									value={option.value}
									disabled={option.disabled}
								>
									{option.label}
								</option>
							))}
					</select>
				</label>
			)}
			<label className="flex flex-col gap-1 text-xs">
				Describe the task
				<textarea
					// biome-ignore lint/a11y/noAutofocus: the window opens on a click and should take the typing
					autoFocus
					rows={7}
					value={text}
					placeholder="What do you want, and why? A few sentences are enough."
					onChange={(event) => setText(event.target.value)}
					onKeyDown={(event) => {
						if (
							event.key === "Enter" &&
							(event.metaKey || event.ctrlKey) &&
							!event.nativeEvent.isComposing
						) {
							event.preventDefault();
							start();
						}
					}}
					className={`${CONTROL} h-auto resize-y py-2 text-sm`}
				/>
			</label>
			{blocked && (
				<p role="alert" className="text-xs text-destructive">
					The bb project of {chosen?.prefix} no longer exists. Relink the
					project (Projects, then Relink) or pick another one.
				</p>
			)}
			<RunChoices
				options={choices.options}
				error={choices.error}
				preset={preset}
				onPreset={setPreset}
			/>
			{props.error && (
				<p role="alert" className="text-xs text-destructive">
					{props.error}
				</p>
			)}
			<div className="flex items-center justify-between gap-3">
				<button
					type="button"
					disabled={!ready}
					onClick={() => props.onSkip(project, text, preset)}
					className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
					title="Create the task in the backlog as written, with no definition of done"
				>
					Skip interview
				</button>
				<Button
					type="submit"
					tone="primary"
					loading={props.busy === "start"}
					disabled={!ready}
					title="Start the interview (Cmd/Ctrl+Enter)"
				>
					Start
				</Button>
			</div>
		</form>
	);
};
