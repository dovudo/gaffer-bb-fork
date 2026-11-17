// The task header with its inline editors (title, status, priority, labels), the stage's main actions and
// a "⋯" menu with the recovery actions (Release, Set status…, Delete).
import { useState } from "react";
import {
	type BoardLayout,
	DragRule,
	type TaskDetail,
} from "../../../src/board/ui.js";
import {
	briefQuestionId,
	type DecisionBrief,
	queueLine,
	showsConflictActions,
	statusMoves,
} from "../../../src/ui/index.js";
import { DangerMenu } from "../../actions/index.js";
import {
	Button,
	PriorityChip,
	ProjectChip,
	RelativeTime,
	StatusChip,
	useProjects,
} from "../../shared/index.js";
import { DecisionCard } from "../banner/decision-card.js";
import { FlowActions } from "../body/flow-actions.js";
import { useTaskActions } from "../task-actions/index.js";
import { LabelEditor } from "./labels.js";
import { NowBanner } from "./now.js";
import { PriorityPicker } from "./priority-picker.js";
import { StatusPicker } from "./status-picker.js";
import { EditableTitle } from "./title.js";

/** Title, project, status, priority and labels; editable unless gaffer is working on the task. */
export const TaskHeader = (props: {
	detail: TaskDetail;
	layout: BoardLayout | null;
	onMove: (key: string, to: string) => void;
	/** The decision card of a task in the Needs you lane; null elsewhere. */
	decision: DecisionBrief | null;
}) => {
	const actions = useTaskActions();
	const [more, setMore] = useState(false);
	// A drop into Canceled asks first, like the Cancel button does.
	const [confirmCancel, setConfirmCancel] = useState(false);
	const { task, tracker, stageIcon, stageTitle, stageDrag } = props.detail;
	// The columns a drag could land in: a person moves the task there from this menu.
	const moves = statusMoves(props.layout, props.detail.stage, {
		actions: props.detail.actions,
		hiddenEffects: props.detail.hiddenEffects,
		missingStages: [],
	});
	const locked = stageDrag !== DragRule.Free;
	// A task that waits for the person shows the decision card instead of the status line and the row of every
	// stage action.
	const { decision } = props;
	const { tags } = useProjects();
	const color = tags.find((tag) => tag.prefix === tracker?.prefix)?.color;

	return (
		<>
			<header className="space-y-2 px-4 pb-3">
				<EditableTitle
					key={task.key}
					title={task.title}
					locked={locked}
					onSave={(title) => actions.update({ title })}
				/>
				{!decision && <NowBanner detail={props.detail} layout={props.layout} />}
				<div className="flex flex-wrap items-center gap-1.5">
					{tracker && (
						<ProjectChip
							projectId={tracker.prefix}
							projectName={tracker.projectName}
							color={color}
						/>
					)}
					{moves.length === 0 ? (
						<StatusChip icon={stageIcon} title={stageTitle} />
					) : (
						<StatusPicker
							stage={props.detail.stage}
							title={stageTitle}
							icon={stageIcon}
							moves={moves}
							onPick={(stage) =>
								stage === "canceled"
									? setConfirmCancel(true)
									: props.onMove(task.key, stage)
							}
						/>
					)}
					{props.detail.queue && (
						<span className="text-xs text-muted-foreground">
							{queueLine(props.detail.queue)}
						</span>
					)}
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
					<Button
						tone="ghost"
						aria-label="More actions"
						aria-pressed={more}
						title="More: release, set status, delete"
						onClick={() => setMore(!more)}
					>
						⋯
					</Button>
				</div>
				{confirmCancel && (
					<div className="flex items-center gap-2 text-xs">
						<span>Cancel this task? Gaffer stops its run.</span>
						<Button
							tone="danger"
							onClick={() => {
								setConfirmCancel(false);
								props.onMove(task.key, "canceled");
							}}
						>
							Cancel task
						</Button>
						<Button tone="ghost" onClick={() => setConfirmCancel(false)}>
							Keep
						</Button>
					</div>
				)}
				{more && (
					<DangerMenu
						key={task.key}
						status={task.status}
						hiddenEffects={props.detail.hiddenEffects}
						{...actions.danger}
					/>
				)}
			</header>
			{decision ? (
				<DecisionCard
					key={`${task.key}:${decision.kind}:${briefQuestionId(decision) ?? ""}`}
					brief={decision}
					actions={props.detail.actions}
					hiddenEffects={props.detail.hiddenEffects}
					conflictStop={showsConflictActions(props.detail.ledger)}
					adoptable={props.detail.adoptable}
					markable={props.detail.ledger !== null}
				/>
			) : (
				<FlowActions key={task.key} detail={props.detail} bare />
			)}
		</>
	);
};
