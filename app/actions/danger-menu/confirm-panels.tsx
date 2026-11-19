import { deleteCopy, releaseCopy } from "../../../src/ui/index.js";
import { DangerPanel } from "./panel.js";

// The Release and Delete confirmations of DangerMenu, each naming what it loses.
export const ReleasePanel = (props: {
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => <DangerPanel copy={releaseCopy} {...props} />;

// `refused`: the last delete was refused, so the button offers "Delete anyway".
export const DeletePanel = (props: {
	refused: boolean;
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<DangerPanel
		copy={deleteCopy(props.refused)}
		busy={props.busy}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	/>
);
