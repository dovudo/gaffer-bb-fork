// The task header with its inline editors (title, status, priority, labels), the stage's main actions and
// a "⋯" menu with the recovery actions (Release, Set status…, Delete).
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
import { closingDanger, DangerMenu } from "../../actions/index.js";
import { RuleOfferLine, RuleUseLine } from "../../rules/index.js";
import {
	ConfirmPanel,
	ErrorLine,
	MoreMenu,
	type MoveTask,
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
import { useStatusMove } from "./use-status-move.js";

/** Title, project, status, priority and labels; editable unless gaffer is working on the task. */
export const TaskHeader = (props: {
	detail: TaskDetail;
	layout: BoardLayout | null;
	onMove: MoveTask;
	/** The decision card of a task in the Needs you lane; null elsewhere. */
	decision: DecisionBrief | null;
}) => {
	const actions = useTaskActions();
	const { task, tracker, stageIcon, stageTitle, stageDrag } = props.detail;
	// A move that cancels the task or stops its agent asks first, like the Cancel button does.
	const status = useStatusMove(
		task.key,
		props.detail.stage,
		props.layout,
		props.onMove,
	);
	// The columns a drag could land in: a person moves the task there from this menu.
	const moves = statusMoves(props.layout, props.detail.stage, {
		actions: props.detail.actions,
		hiddenEffects: props.detail.hiddenEffects,
		missingStages: [],
		hermesCard: props.detail.hermes === true,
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
							onPick={status.pick}
						/>
					)}
					{props.detail.machineLine && (
						<span className="text-xs text-muted-foreground">
							{props.detail.machineLine}
						</span>
					)}
					{props.detail.taskModel && (
						<span className="text-xs text-muted-foreground">
							Model: {props.detail.taskModel}
						</span>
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
					<MoreMenu
						key={task.key}
						label="More actions"
						title="More: release, set status, delete"
					>
						{(close) => (
							<DangerMenu
								status={task.status}
								hiddenEffects={props.detail.hiddenEffects}
								setStatus={props.detail.hermes !== true}
								{...closingDanger(actions.danger, close)}
							/>
						)}
					</MoreMenu>
				</div>
				{status.pending && (
					<ConfirmPanel
						copy={status.pending.copy}
						onConfirm={status.confirm}
						onCancel={status.dismiss}
					/>
				)}
				<ErrorLine message={status.error} />
			</header>
			{decision ? (
				<DecisionCard
					key={`${task.key}:${decision.kind}:${briefQuestionId(decision) ?? ""}`}
					brief={decision}
					project={{ id: task.tracker, name: tracker?.projectName ?? null }}
					actions={props.detail.actions}
					hiddenEffects={props.detail.hiddenEffects}
					conflictStop={showsConflictActions(props.detail.ledger)}
					adoptable={props.detail.adoptable}
					markable={props.detail.ledger !== null}
				/>
			) : (
				<FlowActions key={task.key} detail={props.detail} bare />
			)}
			<div className="mx-4 mb-3 empty:hidden">
				<RuleOfferLine taskKey={task.key} />
			</div>
			{props.detail.ruleUse && (
				<RuleUseLine
					use={props.detail.ruleUse}
					waits={decision !== null}
					actions={props.detail.actions}
				/>
			)}
		</>
	);
};
