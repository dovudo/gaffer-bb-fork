import { ButtonId, type LayoutAction } from "../../../src/board/ui.js";
import { FaceTone, shows } from "../../../src/ui/index.js";
import { ErrorLine } from "../../shared/index.js";
import { FacedButton } from "../faced-button/index.js";
import { ChangeForm } from "./change-form.js";
import { useReview } from "./use-review.js";

/**
 * Approve is the area's one primary button; Request changes and Rebuild are outline buttons. Approve and
 * Rebuild ask in a popover first (CONFIRM_BUTTONS). Errors show under the buttons. All three are
 * FacedButtons (ADR 0024); the change form closes once Request changes is hidden.
 */
export const ReviewActions = (props: {
	actions: readonly LayoutAction[];
	hiddenEffects: readonly string[];
}) => {
	const review = useReview();
	const { busy, asking } = review;

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap gap-2">
				<FacedButton
					{...props}
					buttonId={ButtonId.Approve}
					literal={{ label: "Approve and merge", tone: FaceTone.Primary }}
					loading={busy === "approve"}
					disabled={busy !== null}
					onClick={() => void review.approve()}
				/>
				<FacedButton
					{...props}
					buttonId={ButtonId.RequestChanges}
					literal={{ label: "Request changes", tone: FaceTone.Default }}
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
			<ErrorLine message={review.error} />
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
