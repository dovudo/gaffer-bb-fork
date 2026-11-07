import type { ReactNode } from "react";
import { Button } from "../../shared/index.js";

export const DangerPanel = (props: {
	children: ReactNode;
	confirm: string;
	tone: "primary" | "danger";
	busy: boolean;
	disabled?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}) => {
	return (
		<div className="space-y-2 rounded-md border border-border p-2">
			{props.children}
			<div className="flex gap-2">
				<Button
					tone={props.tone}
					loading={props.busy}
					disabled={props.disabled}
					onClick={props.onConfirm}
				>
					{props.confirm}
				</Button>
				<Button tone="ghost" disabled={props.busy} onClick={props.onCancel}>
					Never mind
				</Button>
			</div>
		</div>
	);
};
