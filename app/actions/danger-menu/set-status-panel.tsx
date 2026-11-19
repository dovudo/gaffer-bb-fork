import type { Stage } from "../../../src/board/ui.js";
import { setStatusCopy } from "../../../src/ui/index.js";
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
			copy={setStatusCopy(status)}
			busy={busy}
			disabled={status === props.current}
			onConfirm={props.onConfirm}
			onCancel={props.onCancel}
		>
			<StatusPicker status={status} busy={busy} onChange={props.onChange} />
		</DangerPanel>
	);
};
