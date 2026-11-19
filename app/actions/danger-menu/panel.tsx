import type { ReactNode } from "react";
import type { ConfirmCopy } from "../../../src/ui/index.js";
import { ConfirmPanel } from "../../shared/index.js";

// One recovery action's confirmation (ConfirmPanel): its sentence, the action as a verb and Cancel.
export const DangerPanel = (props: {
	copy: ConfirmCopy;
	busy: boolean;
	disabled?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
	children?: ReactNode;
}) => (
	<ConfirmPanel
		copy={props.copy}
		busy={props.busy}
		disabled={props.disabled}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	>
		{props.children}
	</ConfirmPanel>
);
