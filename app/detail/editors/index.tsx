// The task header with its inline editors: the title, the priority and the labels.
import { DragRule, type TaskDetail } from "../../../src/board/ui.js";
import {
	PriorityChip,
	ProjectChip,
	RelativeTime,
	StatusChip,
	useProjects,
} from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { LabelEditor } from "./labels.js";
import { PriorityPicker } from "./priority-picker.js";
import { EditableTitle } from "./title.js";

/** Title, project, status, priority and labels; editable unless gaffer is working on the task. */
export const TaskHeader = (props: { detail: TaskDetail }) => {
	const actions = useTaskActions();
	const { task, tracker, stageIcon, stageTitle, stageDrag } = props.detail;
	const locked = stageDrag !== DragRule.Free;
	const { tags } = useProjects();
	const color = tags.find((tag) => tag.prefix === tracker?.prefix)?.color;

	return (
		<header className="space-y-2 px-4 pb-3">
			<EditableTitle
				key={task.key}
				title={task.title}
				locked={locked}
				onSave={(title) => actions.update({ title })}
			/>
			<div className="flex flex-wrap items-center gap-1.5">
				{tracker && (
					<ProjectChip
						projectId={tracker.prefix}
						projectName={tracker.projectName}
						color={color}
					/>
				)}
				<StatusChip icon={stageIcon} title={stageTitle} />
				{locked ? (
					<PriorityChip priority={task.priority} />
				) : (
					<PriorityPicker
						priority={task.priority}
						onPick={(priority) => void actions.update({ priority })}
					/>
				)}
				<LabelEditor
					labels={task.labels}
					locked={locked}
					onChange={(labels) => actions.update({ labels })}
				/>
				<span className="text-xs text-muted-foreground">
					updated <RelativeTime at={task.updatedAt} />
				</span>
			</div>
		</header>
	);
};
