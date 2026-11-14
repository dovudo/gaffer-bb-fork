import { Column, type TaskDetail } from "../../../src/board/ui.js";
import { effectErrorLine, kanbanColumnOf } from "../../../src/ui/index.js";
import type { Approval } from "../../shared/index.js";
import { HumanReviewSection } from "../review/index.js";
import { PrSection } from "./pr-section.js";

/** The PR facts and the human review buttons; a parked task's question is in the header (NeedsYouCard). */
export const StatusSections = (props: {
	detail: TaskDetail;
	approval: Approval | undefined;
}) => {
	const { detail } = props;
	const { ledger, review } = detail;
	const column = kanbanColumnOf(detail);

	return (
		<>
			{detail.effectError && (
				<p role="alert" className="text-sm text-red-500">
					{effectErrorLine(detail.effectError)}
				</p>
			)}
			<PrSection detail={detail} />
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
