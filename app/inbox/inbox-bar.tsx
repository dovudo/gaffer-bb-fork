import type { InboxData } from "../../src/board/ui.js";
import { acceptBlocked, startedItems } from "../../src/ui/index.js";
import { Button, CONTROL } from "../shared/index.js";
import type { InboxState } from "./use-inbox.js";

type Item = InboxData["items"][number];

// The bulk actions over the picked suggestions, «Взять все начатые», and the project they go to.
export const InboxBar = (props: {
	inbox: InboxData;
	state: InboxState;
	picked: readonly Item[];
	projectId: string | null;
	onProject: (projectId: string | null) => void;
	onDone: () => void;
}) => {
	const { inbox, state, picked, projectId } = props;
	const ids = picked.map((item) => item.identifier);
	const started = startedItems(inbox.items);
	const blocked = acceptBlocked(picked, projectId);
	const startedBlocked = acceptBlocked(started, projectId);

	return (
		<div className="flex flex-wrap items-center gap-2 py-1">
			<select
				aria-label="Проект для задач"
				className={CONTROL}
				value={projectId ?? ""}
				onChange={(event) => props.onProject(event.target.value || null)}
			>
				<option value="">Проект: по команде Linear</option>
				{inbox.projects.map((project) => (
					<option key={project.id} value={project.id}>
						{project.prefix} — {project.name}
					</option>
				))}
			</select>
			<Button
				tone="success"
				disabled={state.busy || blocked !== null}
				title={blocked ?? undefined}
				onClick={() => void state.accept(ids, projectId).then(props.onDone)}
			>
				В бэклог ({picked.length})
			</Button>
			<Button
				tone="ghost"
				disabled={state.busy || picked.length === 0}
				onClick={() => void state.dismiss(ids).then(props.onDone)}
			>
				Не нужно ({picked.length})
			</Button>
			<Button
				disabled={state.busy || startedBlocked !== null}
				title={startedBlocked ?? undefined}
				onClick={() => void state.acceptStarted(projectId).then(props.onDone)}
			>
				Взять все начатые ({started.length})
			</Button>
		</div>
	);
};
