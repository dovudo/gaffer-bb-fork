import { Column, type TaskDetail } from "../../../src/board/ui.js";
import {
	effectErrorLine,
	kanbanColumnOf,
	lastRunRef,
	lastStopReason,
	showsConflictActions,
} from "../../../src/ui/index.js";
import type { Approval } from "../../shared/index.js";
import { NeedsHumanBanner } from "../banner/index.js";
import { HumanReviewSection } from "../review/index.js";
import { PrSection } from "./pr-section.js";

/** The needs-human banner or the human review buttons, by the task's column. */
export const StatusSections = (props: {
	detail: TaskDetail;
	approval: Approval | undefined;
}) => {
	const { detail } = props;
	const { task, ledger, history, review } = detail;
	const column = kanbanColumnOf(detail);

	return (
		<>
			{detail.effectError && (
				<p role="alert" className="text-sm text-red-500">
					{effectErrorLine(detail.effectError)}
				</p>
			)}
			<PrSection detail={detail} />
			{column === Column.NeedsHuman && (
				<NeedsHumanBanner
					key={task.key}
					stageIcon={detail.stageIcon}
					stageTitle={detail.stageTitle}
					actions={detail.actions}
					hiddenEffects={detail.hiddenEffects}
					reason={lastStopReason(history)}
					thread={lastRunRef(history)}
					conflictStop={showsConflictActions(ledger)}
					adoptable={detail.adoptable}
					markable={ledger !== null}
				/>
			)}
			{column === Column.Review && ledger && (
				<HumanReviewSection
					review={review}
					approval={props.approval}
					actions={detail.actions}
					hiddenEffects={detail.hiddenEffects}
				/>
			)}
		</>
	);
};
