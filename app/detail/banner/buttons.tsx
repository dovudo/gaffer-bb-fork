import { ButtonId } from "../../../src/board/ui.js";
import { FaceTone } from "../../../src/ui/index.js";
import { useTaskActions } from "../task-actions/index.js";
import { ConflictButtons } from "./conflict-buttons.js";
import { EffectButton } from "./effect-button.js";
import { MarkMergedButton } from "./mark-merged.js";
import type { BannerFacts, BannerRun } from "./types.js";

// Retry ("Try from scratch", primary), Adopt branch, Investigate and Cancel task ("Cancel task", danger) are
// EffectButtons for their ButtonId with today's text and tone as the literal; `facts` goes on to
// ConflictButtons and MarkMergedButton, which gate and face their own buttons (ADR 0024).
export const BannerButtons = (props: BannerRun & { facts: BannerFacts }) => {
	const actions = useTaskActions();
	const { facts } = props;
	const { conflictStop, adoptable, markable } = facts;
	const shared = { facts, busy: props.busy, run: props.run };

	return (
		<div className="flex flex-wrap gap-2">
			{conflictStop ? (
				<ConflictButtons {...shared} />
			) : (
				<EffectButton
					{...shared}
					buttonId={ButtonId.Retry}
					literal={{ label: "Try from scratch", tone: FaceTone.Primary }}
					which="retry"
					action={actions.retry}
				/>
			)}
			{!conflictStop && adoptable && (
				<EffectButton
					{...shared}
					buttonId={ButtonId.Adopt}
					literal={{ label: "Adopt branch", tone: FaceTone.Default }}
					which="adopt"
					action={actions.adopt}
				/>
			)}
			{markable && <MarkMergedButton {...shared} />}
			<EffectButton
				{...shared}
				buttonId={ButtonId.Investigate}
				literal={{ label: "Investigate", tone: FaceTone.Default }}
				which="investigate"
				title="Open a chat where an agent finds out what went wrong"
				action={actions.investigate}
			/>
			<EffectButton
				{...shared}
				buttonId={ButtonId.Cancel}
				literal={{ label: "Cancel task", tone: FaceTone.Danger }}
				which="cancel"
				action={actions.cancel}
			/>
		</div>
	);
};
