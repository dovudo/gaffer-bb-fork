import { useState } from "react";
import { ButtonId } from "../../../src/board/ui.js";
import { FaceTone } from "../../../src/ui/index.js";
import { FacedButton } from "../faced-button/index.js";
import {
	markMergedOffersForce,
	useTaskActions,
} from "../task-actions/index.js";
import type { BannerRun, ButtonFacts } from "./types.js";

// Renders only when shows(facts.hiddenEffects, ButtonId.MarkMerged) holds. Its face is
// buttonFace(facts.actions, EffectName.MarkMerged, { label: "Mark merged", tone: FaceTone.Default }); after
// a refusal that force skips, the label gains the suffix " anyway" (ADR 0024).
export const MarkMergedButton = (props: BannerRun & { facts: ButtonFacts }) => {
	const actions = useTaskActions();
	const [refused, setRefused] = useState(false);

	const mark = async () => {
		const message = await actions.markMerged(refused);

		// Only a refusal that force skips offers "anyway"; other errors are just shown.
		setRefused(!refused && markMergedOffersForce(message));

		return message;
	};

	return (
		<FacedButton
			{...props.facts}
			buttonId={ButtonId.MarkMerged}
			literal={{ label: "Mark merged", tone: FaceTone.Default }}
			text={(label) => (refused ? `${label} anyway` : label)}
			loading={props.busy === "mark-merged"}
			disabled={props.busy !== null}
			title="The change was merged outside gaffer: close the task as done"
			onClick={() => void props.run("mark-merged", mark)}
		/>
	);
};
