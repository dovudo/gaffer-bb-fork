import { ButtonId, type LayoutAction } from "../../../src/board/ui.js";
import { FaceTone, shows } from "../../../src/ui/index.js";
import { FacedButton } from "../faced-button/index.js";
import { ChangeForm } from "./change-form.js";
import { useReview } from "./use-review.js";

/**
 * Rebuild with context, and Request changes' error, show under the buttons. Approve, Request changes and
 * Rebuild are FacedButtons (ADR 0024); the change form closes once Request changes is hidden.
 */
export const ReviewActions = (props: {
	actions: readonly LayoutAction[];
	hiddenEffects: readonly string[];
}) => {
	const review = useReview();
	const { busy, asking } = review;

	return (
		<div className="space-y-2">
			<div className="flex gap-2">
				<FacedButton
					{...props}
					buttonId={ButtonId.Approve}
					literal={{ label: "Approve", tone: FaceTone.Success }}
					loading={busy === "approve"}
					disabled={busy !== null}
					onClick={() => void review.approve()}
				/>
				<FacedButton
					{...props}
					buttonId={ButtonId.RequestChanges}
					literal={{ label: "Request changes", tone: FaceTone.Warning }}
					aria-pressed={asking}
					disabled={busy !== null}
					onClick={() => review.setAsking(!asking)}
				/>
				<FacedButton
					{...props}
					buttonId={ButtonId.Rebuild}
					literal={{ label: "Rebuild with context", tone: FaceTone.Default }}
					loading={busy === "rebuild"}
					disabled={busy !== null}
					title="Start again from a fresh copy of main; the agent gets this branch and the task's history to learn from"
					onClick={review.rebuild}
				/>
			</div>
			{review.error && (
				<p className="text-xs text-destructive">{review.error}</p>
			)}
			{asking && shows(props.hiddenEffects, ButtonId.RequestChanges) && (
				<ChangeForm
					busy={busy !== null}
					sending={busy === "changes"}
					comment={review.comment}
					onComment={review.setComment}
					onSend={(text) => void review.changes(text)}
					onCancel={() => review.setAsking(false)}
				/>
			)}
		</div>
	);
};
