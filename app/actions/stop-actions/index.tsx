// Operator stop: Stop agent, Move to backlog and Cancel task for a task in Building, Verifying
// or Human review, with a confirmation that names what is lost.
import {
	facedChoices,
	showsStopActions,
	stopAvailability,
} from "../../../src/ui/index.js";
import { ErrorLine } from "../../shared/index.js";
import { ClickShield } from "../click-shield.js";
import { ChoiceButtons } from "./choice-buttons.js";
import { StopConfirm } from "./confirm.js";
import type { StopActionsProps, StopTarget } from "./types.js";
import { useStop } from "./use-stop.js";

export type { StopTarget };
export { showsStopActions };

export const StopActions = (props: StopActionsProps) => {
	const { confirming, setConfirming, busy, error, run } = useStop(props.onStop);
	const availability = stopAvailability(props.column, props.phase);
	const disabled = !availability.available || props.stopping || busy;
	const choices = facedChoices(props.hiddenEffects, props.actions);
	const choice = choices.find((item) => item.to === confirming);

	return (
		<ClickShield>
			<ChoiceButtons
				choices={choices}
				confirming={confirming}
				disabled={disabled}
				title={availability.reason}
				onPick={setConfirming}
			/>
			{props.stopping && (
				<p className="text-xs text-muted-foreground">Stopping…</p>
			)}
			{!availability.available && availability.reason && (
				<p className="text-xs text-muted-foreground">{availability.reason}</p>
			)}
			{choice && !disabled && (
				<StopConfirm
					choice={choice}
					column={props.column}
					busy={busy}
					onConfirm={() => void run(choice.to)}
					onCancel={() => setConfirming(null)}
				/>
			)}
			<ErrorLine message={error} />
		</ClickShield>
	);
};
