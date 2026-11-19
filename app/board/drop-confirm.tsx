import type { ConfirmCopy } from "../../src/ui/index.js";
import { ConfirmPanel } from "../shared/index.js";

// The confirmation of a drop that cancels the task or stops its agent, laid over the board where the drop
// notices show; the card stays where it was until it is confirmed.
export const DropConfirm = (props: {
	copy: ConfirmCopy;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<div className="absolute bottom-4 left-1/2 z-30 w-80 -translate-x-1/2 shadow-lg">
		<ConfirmPanel
			copy={props.copy}
			onConfirm={props.onConfirm}
			onCancel={props.onCancel}
		/>
	</div>
);
