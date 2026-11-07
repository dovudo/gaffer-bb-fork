import type { Column } from "../../../src/board/ui.js";
import { stopLoss } from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";
import type { StopChoice } from "./types.js";

export const StopConfirm = (props: {
	choice: StopChoice;
	column: Column;
	busy: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => {
	const { choice, busy } = props;

	return (
		<div className="space-y-2 rounded-md border border-border p-2">
			<p className="text-xs">
				{choice.label}? {stopLoss(props.column)}
			</p>
			<div className="flex gap-2">
				<Button
					tone={choice.tone === "danger" ? "danger" : "primary"}
					loading={busy}
					onClick={props.onConfirm}
				>
					Confirm
				</Button>
				<Button tone="ghost" disabled={busy} onClick={props.onCancel}>
					Never mind
				</Button>
			</div>
		</div>
	);
};
