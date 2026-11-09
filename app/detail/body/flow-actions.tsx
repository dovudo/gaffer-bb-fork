import type { ReactNode } from "react";
import type { TaskDetail } from "../../../src/board/ui.js";
import {
	flowActions,
	flowNeedsConfirm,
	SPEC_BUTTON_TONE,
} from "../../../src/ui/index.js";
import { ConfirmButton } from "../../shared/index.js";
import { ChangeForm } from "../review/index.js";
import { Section } from "../section/index.js";
import { useFlowActions } from "./use-flow-actions.js";

// The pinned stage's spec-only actions (flowActions(detail.actions)) with their spec labels and tones.
// A NeedsComment action opens ChangeForm and sends its comment through runAction; refusals show inline.
// Under kanban it renders nothing (ADR 0024).
export const FlowActions = (props: {
	detail: TaskDetail;
	/** Without the section frame: the header shows the actions under the chips. */
	bare?: boolean;
}) => {
	const flow = useFlowActions();
	const { busy, asking } = flow;
	const shown = flowActions(props.detail.actions);

	if (shown.length === 0) {
		return null;
	}

	const frame = (children: ReactNode) =>
		props.bare ? (
			<div className="px-4 pb-3">{children}</div>
		) : (
			<Section title="Flow actions">{children}</Section>
		);

	return frame(
		<>
			<div className="flex flex-wrap gap-2">
				{shown.map((action) => (
					<ConfirmButton
						key={action.effect}
						confirm={!action.needsComment && flowNeedsConfirm(action)}
						label={action.label}
						tone={SPEC_BUTTON_TONE[action.tone]}
						aria-pressed={
							action.needsComment ? asking === action.effect : undefined
						}
						loading={busy === action.effect}
						disabled={busy !== null}
						onClick={() => flow.pick(action)}
					/>
				))}
			</div>
			{flow.error && (
				<p className="mt-2 text-xs text-destructive">{flow.error}</p>
			)}
			{asking !== null && shown.some((action) => action.effect === asking) && (
				<ChangeForm
					busy={busy !== null}
					sending={busy === asking}
					comment={flow.comment}
					onComment={flow.setComment}
					onSend={(text) => void flow.run(asking, text)}
					onCancel={() => flow.setAsking(null)}
				/>
			)}
		</>,
	);
};
