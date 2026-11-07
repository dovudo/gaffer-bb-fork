import type { Stage } from "../../../src/board/ui.js";
import { DangerPanel } from "./panel.js";
import { StatusPicker } from "./status-picker.js";

export const SetStatusPanel = (props: {
	current: Stage;
	status: Stage;
	busy: boolean;
	onChange: (status: Stage) => void;
	onConfirm: () => void;
	onCancel: () => void;
}) => {
	const { status, busy } = props;

	return (
		<DangerPanel
			confirm="Set status"
			tone="danger"
			busy={busy}
			disabled={status === props.current}
			onConfirm={props.onConfirm}
			onCancel={props.onCancel}
		>
			<StatusPicker status={status} busy={busy} onChange={props.onChange} />
			<p className="text-xs">
				Set the status to {status}? Gaffer stops the run and releases the ledger
				row first, then writes the status.
			</p>
		</DangerPanel>
	);
};
