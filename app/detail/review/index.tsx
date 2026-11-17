// The Human review section: the reviewer's report, the board's optimistic Approve state,
// and the buttons Approve, Request changes with a comment, and Rebuild with context.
import type { LayoutAction, TaskDetail } from "../../../src/board/ui.js";
import type { Approval } from "../../shared/index.js";
import { ReviewReport } from "../review-report/index.js";
import { Section } from "../section/index.js";
import { ReviewActions } from "./actions.js";

export { ChangeForm } from "./change-form.js";

export const HumanReviewSection = (props: {
	review: TaskDetail["review"];
	/** The board's optimistic Approve state for this task, if any. */
	approval: Approval | undefined;
	actions: readonly LayoutAction[];
	hiddenEffects: readonly string[];
	/** False while the decision card above offers Approve and Request changes. */
	buttons: boolean;
}) => {
	const { approval } = props;

	return (
		<Section title="Human review">
			{props.review && (
				<div className="mb-3">
					<ReviewReport review={props.review} />
				</div>
			)}
			{approval && approval.reason === undefined ? (
				<p className="text-xs text-emerald-500">Approved — merging…</p>
			) : (
				<div className="space-y-2">
					{approval?.reason && (
						<p className="text-xs text-amber-400">{approval.reason}</p>
					)}
					{props.buttons && (
						<ReviewActions
							actions={props.actions}
							hiddenEffects={props.hiddenEffects}
						/>
					)}
				</div>
			)}
		</Section>
	);
};
