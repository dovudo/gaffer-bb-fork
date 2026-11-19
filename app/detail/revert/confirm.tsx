import { revertCopy } from "../../../src/ui/index.js";
import { ConfirmPanel } from "../../shared/index.js";

export const RevertConfirm = (props: {
	range: { base: string; tip: string };
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<ConfirmPanel
		copy={revertCopy(props.range)}
		busy={props.busy}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	/>
);
