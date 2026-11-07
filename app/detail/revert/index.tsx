// The Revert section of a done task: a confirm step names the range first.
import { ButtonId, type TaskDetail } from "../../../src/board/ui.js";
import { FaceTone, shows } from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";
import { FacedButton } from "../faced-button/index.js";
import { RevertConfirm } from "./confirm.js";
import { RevertStatus } from "./status.js";
import { useRevert } from "./use-revert.js";

export const RevertActions = (props: {
	revert: TaskDetail["revert"];
	/** The pin's actions and hidden effects, for the Revert button (ADR 0024). */
	facts: Pick<TaskDetail, "actions" | "hiddenEffects">;
}) => {
	const { confirming, setConfirming, busy, error, run } = useRevert();
	const { state, range } = props.revert;

	const errorLine = error && (
		<p className="text-xs text-destructive">{error}</p>
	);

	if (state === "parked") {
		return (
			<div className="space-y-2">
				<RevertStatus revert={props.revert} />
				<Button
					tone="ghost"
					loading={busy}
					disabled={busy}
					onClick={() => void run(true)}
				>
					Cancel revert
				</Button>
				{errorLine}
			</div>
		);
	}

	if (state !== "available" || !range) {
		return <RevertStatus revert={props.revert} />;
	}

	// A hidden Revert also drops an open confirmation (ADR 0024).
	if (!confirming || !shows(props.facts.hiddenEffects, ButtonId.Revert)) {
		return (
			<FacedButton
				{...props.facts}
				buttonId={ButtonId.Revert}
				literal={{ label: "Revert", tone: FaceTone.Warning }}
				onClick={() => setConfirming(true)}
			/>
		);
	}

	return (
		<div className="space-y-2">
			<RevertConfirm
				range={range}
				busy={busy}
				onConfirm={() => void run(false)}
				onCancel={() => setConfirming(false)}
			/>
			{errorLine}
		</div>
	);
};
