import { DangerPanel } from "./panel.js";

// The Release and Delete confirmations of DangerMenu, each naming what it loses.
export const ReleasePanel = (props: {
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<DangerPanel
		confirm="Confirm"
		tone="primary"
		busy={props.busy}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	>
		<p className="text-xs">
			Release? Gaffer stops the run, retires its thread link and lets go of the
			ledger row. The status stays.
		</p>
	</DangerPanel>
);

// `refused`: the last delete was refused, so the button offers "Delete anyway".
export const DeletePanel = (props: {
	refused: boolean;
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => (
	<DangerPanel
		confirm={props.refused ? "Delete anyway" : "Confirm"}
		tone="danger"
		busy={props.busy}
		onConfirm={props.onConfirm}
		onCancel={props.onCancel}
	>
		<p className="text-xs">
			Delete? The task, its comments, events, labels, relations and attachments
			are removed for good.
		</p>
	</DangerPanel>
);
