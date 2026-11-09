import { useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { newTaskProject, realTrackers } from "../../src/ui/index.js";
import { Button, CONTROL, readPersisted } from "../shared/index.js";
import { LAST_PROJECT_KEY } from "./create-task.js";
import type { GoalDraft } from "./types-header.js";

const isText = (value: unknown): value is string => typeof value === "string";

// The New goal form: a project (required; on "all projects" a picker), the goal and optional architecture
// notes. Submitting starts a planner on a strong model; nothing is built until the plan is approved.
export const NewGoalForm = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	onGoal: (draft: GoalDraft) => Promise<void>;
	close: () => void;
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
	const [goal, setGoal] = useState("");
	const [notes, setNotes] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const ready = project !== "" && goal.trim() !== "" && !busy;

	const submit = () => {
		if (!ready) {
			return;
		}

		setBusy(true);
		setError(null);
		props
			.onGoal({ tracker: project, goal: goal.trim(), notes: notes.trim() })
			.then(props.close, (cause) =>
				setError(cause instanceof Error ? cause.message : String(cause)),
			)
			.finally(() => setBusy(false));
	};

	return (
		<form
			aria-label="New goal"
			className="absolute left-0 top-9 z-40 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			{all && (
				<label className="flex flex-col gap-1">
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
						{realTrackers(props.trackers).map((item) => (
							<option key={item.id} value={item.id}>
								{item.prefix} · {item.projectName}
								{item.configured === false ? " (not set up)" : ""}
							</option>
						))}
					</select>
				</label>
			)}
			<textarea
				// biome-ignore lint/a11y/noAutofocus: the form opens on a click and should take the typing
				autoFocus
				aria-label="Goal"
				placeholder="Goal: what should come out of it"
				rows={6}
				value={goal}
				onChange={(event) => setGoal(event.target.value)}
				className={`${CONTROL} h-auto py-1`}
			/>
			<textarea
				aria-label="Architecture notes"
				placeholder="Architecture notes (optional)"
				rows={3}
				value={notes}
				onChange={(event) => setNotes(event.target.value)}
				className={`${CONTROL} h-auto py-1`}
			/>
			<p className="text-muted-foreground">
				A strong model reads the repository (read-only) and proposes a plan.
				Tasks are created and started only after you approve the plan.
			</p>
			{error && <p className="text-destructive">{error}</p>}
			<div className="flex justify-end gap-2">
				<Button type="button" tone="ghost" onClick={props.close}>
					Cancel
				</Button>
				<Button type="submit" tone="primary" loading={busy} disabled={!ready}>
					Plan it
				</Button>
			</div>
		</form>
	);
};
