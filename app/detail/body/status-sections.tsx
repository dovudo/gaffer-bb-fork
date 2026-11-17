import { Column, type TaskDetail } from "../../../src/board/ui.js";
import { effectErrorLine, kanbanColumnOf } from "../../../src/ui/index.js";
import type { Approval } from "../../shared/index.js";
import { HumanReviewSection } from "../review/index.js";
import { PrSection } from "./pr-section.js";

/** The PR facts and the human review buttons; a task under Needs you has its decision card in the header. */
export const StatusSections = (props: {
	detail: TaskDetail;
	approval: Approval | undefined;
	/** False while the decision card offers the review's actions. */
	buttons: boolean;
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
					buttons={props.buttons}
				/>
			)}
		</>
	);
};
