import { useState } from "react";
import { isAllTracker, type Tracker } from "../../src/board/ui.js";
import { newTaskProject, realTrackers } from "../../src/ui/index.js";
import { Button, CONTROL, readPersisted } from "../shared/index.js";
import { LAST_PROJECT_KEY } from "./create-task.js";
import type { NewTaskDraft } from "./types-header.js";

const isText = (value: unknown): value is string => typeof value === "string";

// The New task form: on "all projects" a required project (the last used, else the first configured),
// then the title and description. Enter in the title creates the task in the backlog; only
// "Создать и запустить" starts it. Escape closes the form.
export const NewTaskForm = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	onCreate: (draft: NewTaskDraft) => Promise<void>;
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
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [busy, setBusy] = useState<"backlog" | "start" | null>(null);
	const ready = project !== "" && title.trim() !== "" && busy === null;
	const machine = props.trackers.find((item) => item.id === project)?.machine;

	const create = (start: boolean) => {
		if (!ready) {
			return;
		}

		setBusy(start ? "start" : "backlog");
		props
			.onCreate({ tracker: project, title: title.trim(), description, start })
			.then(props.close, () => undefined)
			.finally(() => setBusy(null));
	};

	return (
		<form
			aria-label="Новая задача"
			className="absolute left-0 top-9 z-40 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 rounded-md border border-border bg-popover p-3 text-xs text-popover-foreground shadow-lg"
			onSubmit={(event) => {
				event.preventDefault();
				create(false);
			}}
			onKeyDown={(event) => event.key === "Escape" && props.close()}
		>
			{all && (
				<label className="flex flex-col gap-1">
					Проект
					<select
						required
						value={project}
						onChange={(event) => setProject(event.target.value)}
						className={CONTROL}
					>
						<option value="" disabled>
							Выберите проект
						</option>
						{realTrackers(props.trackers).map((item) => (
							<option key={item.id} value={item.id}>
								{item.prefix} · {item.projectName}
								{item.machine?.id ? ` · ${item.machine.name}` : ""}
								{item.configured === false ? " (не настроен)" : ""}
							</option>
						))}
					</select>
				</label>
			)}
			{machine && (
				<p
					className="text-muted-foreground"
					title={machine.id ?? "this machine"}
				>
					Машина: {machine.name}
				</p>
			)}
			<input
				// biome-ignore lint/a11y/noAutofocus: the form opens on a click and should take the typing
				autoFocus
				aria-label="Заголовок задачи"
				placeholder="Заголовок"
				value={title}
				onChange={(event) => setTitle(event.target.value)}
				className={CONTROL}
			/>
			<textarea
				aria-label="Описание задачи"
				placeholder="Описание (необязательно)"
				rows={4}
				value={description}
				onChange={(event) => setDescription(event.target.value)}
				className={`${CONTROL} h-auto py-1`}
			/>
			<div className="flex flex-wrap justify-end gap-2">
				<Button type="button" tone="ghost" onClick={props.close}>
					Отмена
				</Button>
				<Button type="submit" loading={busy === "backlog"} disabled={!ready}>
					Создать в бэклоге
				</Button>
				<Button
					type="button"
					tone="primary"
					loading={busy === "start"}
					disabled={!ready}
					title="Создать и сразу отправить в работу"
					onClick={() => create(true)}
				>
					Создать и запустить
				</Button>
			</div>
		</form>
	);
};
