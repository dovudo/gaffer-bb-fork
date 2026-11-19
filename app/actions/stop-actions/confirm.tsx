import type { Column } from "../../../src/board/ui.js";
import { stopCopy } from "../../../src/ui/index.js";
import { ConfirmPanel } from "../../shared/index.js";
import type { StopChoice } from "./types.js";

// The stop choice's confirmation: what is lost, where the task goes, the choice again and the way out.
export const StopConfirm = (props: {
	choice: StopChoice;
	column: Column;
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<ConfirmPanel
		copy={stopCopy(props.choice, props.column)}
		busy={props.busy}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	/>
);
