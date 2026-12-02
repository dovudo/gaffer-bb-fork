// The loaded task in the detail panel: header, description, the needs-human banner,
// the review buttons, the run facts, the agent thread, the review packet,
// and one activity feed of comments and events.
import {
	type BoardLayout,
	Column,
	DragRule,
	type TaskDetail,
} from "../../../src/board/ui.js";
import {
	briefQuestionId,
	buildFeed,
	kanbanColumnOf,
} from "../../../src/ui/index.js";
import { LinearChip } from "../../inbox/index.js";
import {
	type Approval,
	type MoveTask,
	TaskPrefixesContext,
	useQuery,
} from "../../shared/index.js";
import { useDecision } from "../banner/use-decision.js";
import { ActivityFeed, CommentForm } from "../comments/index.js";
import { ContractSection } from "../contract/index.js";
import { CycleSection } from "../cycle/index.js";
import { Description } from "../description/index.js";
import { TaskHeader } from "../editors/index.js";
import { GoalSection } from "../goal/index.js";
import { HermesSection, hermesStore } from "../hermes/index.js";
import { PlanSection } from "../plan/index.js";
import { ProposalSection } from "../proposal/index.js";
import { QuestionsSection } from "../questions/index.js";
import {
	ReviewPacketSection,
	reviewDecisionStore,
} from "../review-packet/index.js";
import { Section } from "../section/index.js";
import { StepsSection } from "../steps/index.js";
import { ActionSections } from "./action-sections.js";
import { GoalSpendSection } from "./goal-spend-section.js";
import { PacketSections } from "./packet-sections.js";
import { RunSection } from "./run-section.js";
import { StatusSections } from "./status-sections.js";
import { ThreadSection } from "./thread-section.js";
import { TokensSection } from "./tokens-section.js";

export const DetailBody = (props: {
	detail: TaskDetail;
	/** Known tracker prefixes: task keys of these link in Markdown. */
	taskPrefixes: readonly string[];
	/** The board's optimistic Approve state for this task, if any. */
	approval: Approval | undefined;
	/** The shown board layout (null while loading) and the move the status menu runs. */
	layout: BoardLayout | null;
	onMove: MoveTask;
}) => {
	const { detail } = props;
	const { task, ledger, history, reviewPacket, comments } = detail;
	// buildFeed leaves the newest review packet comment out; the panel shows the ledger's copy.
	const feed = buildFeed({ comments, history, events: detail.events });
	const briefed = useDecision(detail, props.layout);
	// A mirrored Hermes card has its own decision card and no stage buttons (ADR 0071).
	const { value: hermes } = useQuery(hermesStore, task.key);
	// A Review task's decision packet (ADR 0084) replaces the decision card and the stage's buttons.
	const { value: packet } = useQuery(reviewDecisionStore, task.key);
	const decision = hermes || packet ? null : briefed;

	return (
		<TaskPrefixesContext.Provider value={props.taskPrefixes}>
			<TaskHeader
				detail={detail}
				layout={props.layout}
				onMove={props.onMove}
				decision={decision}
			/>
			{detail.linear && (
				<div className="flex px-4 pb-1">
					<LinearChip linear={detail.linear} />
				</div>
			)}
			{packet && (
				<ReviewPacketSection packet={packet} actions={detail.actions} />
			)}
			<ProposalSection taskKey={task.key} />
			<HermesSection taskKey={task.key} />
			<GoalSection detail={detail} />
			{detail.goalSpend && <GoalSpendSection spend={detail.goalSpend} />}
			<Description
				key={task.key}
				description={task.description}
				locked={detail.stageDrag !== DragRule.Free}
				attachments={detail.attachments}
				folded={decision !== null || Boolean(hermes) || Boolean(packet)}
			/>
			<StatusSections
				detail={detail}
				approval={props.approval}
				buttons={decision === null && !hermes && !packet}
			/>
			<CycleSection cycle={detail.cycle} actions={detail.actions} />
			<QuestionsSection taskKey={task.key} except={briefQuestionId(decision)} />
			<ContractSection taskKey={task.key} />
			<PlanSection taskKey={task.key} />
			<ActionSections detail={detail} />
			{ledger && <RunSection ledger={ledger} />}
			{detail.thread && <ThreadSection thread={detail.thread} />}
			{detail.tokenUsage && <TokensSection usage={detail.tokenUsage} />}
			<StepsSection taskKey={task.key} />
			{reviewPacket && (
				<PacketSections
					packet={reviewPacket}
					open={kanbanColumnOf(detail) === Column.Review}
				/>
			)}
			<Section title="Activity">
				<ActivityFeed items={feed} />
			</Section>
			<Section title="Comment">
				<CommentForm key={task.key} />
			</Section>
		</TaskPrefixesContext.Provider>
	);
};
