import type { ReactNode } from "react";
import {
	type LayoutAction,
	type TaskDetail,
	Tone,
} from "../../../src/board/ui.js";
import {
	actionNeedsConfirm,
	actionRow,
	FaceTone,
	flowActions,
} from "../../../src/ui/index.js";
import { ConfirmButton, ErrorLine, MoreMenu } from "../../shared/index.js";
import { ChangeForm } from "../review/index.js";
import { Section } from "../section/index.js";
import { useFlowActions } from "./use-flow-actions.js";

// The pinned stage's spec-only actions (flowActions(detail.actions)) with their spec labels: one primary,
// outline buttons, red only for a destructive one, and past three buttons the rest in "⋯" (actionRow). A
// costly action asks in a popover (actionNeedsConfirm). A NeedsComment action opens ChangeForm and sends its
// comment through runAction; refusals show inline. Under kanban it renders nothing (ADR 0024).
export const FlowActions = (props: {
	detail: TaskDetail;
	/** Without the section frame: the header shows the actions under the chips. */
	bare?: boolean;
}) => {
	const flow = useFlowActions();
	const { busy, asking } = flow;
	const shown = flowActions(props.detail.actions);
	const row = actionRow(shown);

	if (shown.length === 0) {
		return null;
	}

	const frame = (children: ReactNode) =>
		props.bare ? (
			<div className="px-4 pb-3">{children}</div>
		) : (
			<Section title="Flow actions">{children}</Section>
		);

	const button = (action: LayoutAction, tone: FaceTone, after?: () => void) => (
		<ConfirmButton
			key={action.effect}
			confirm={actionNeedsConfirm(action)}
			effect={action.effect}
			label={action.label}
			tone={tone}
			aria-pressed={action.needsComment ? asking === action.effect : undefined}
			loading={busy === action.effect}
			disabled={busy !== null}
			onClick={() => {
				after?.();
				flow.pick(action);
			}}
		/>
	);

	return frame(
		<>
			<div className="flex flex-wrap items-center gap-2">
				{row.shown.map((item) => button(item.action, item.tone))}
				{row.more.length > 0 && (
					<MoreMenu label="More actions" title="More actions of this stage">
						{(close) => (
							<div className="flex flex-col items-stretch gap-1.5">
								{row.more.map((action) =>
									button(
										action,
										action.tone === Tone.Destructive
											? FaceTone.Danger
											: FaceTone.Default,
										close,
									),
								)}
							</div>
						)}
					</MoreMenu>
				)}
			</div>
			<ErrorLine message={flow.error} />
			{asking !== null && shown.some((action) => action.effect === asking) && (
				<ChangeForm
					busy={busy !== null}
					sending={busy === asking}
					comment={flow.comment}
					onComment={flow.setComment}
					onSend={(text) =>
						void flow.run(
							asking,
							text,
							shown.find((action) => action.effect === asking)?.label,
						)
					}
					onCancel={() => flow.setAsking(null)}
				/>
			)}
		</>,
	);
};
