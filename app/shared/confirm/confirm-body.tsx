import { type MouseEvent, type ReactNode, useRef } from "react";
import type { ConfirmCopy } from "../../../src/ui/index.js";
import { Button } from "../button.js";
import { useOverlayEscape } from "../hotkeys/index.js";
import { useFocusReturn } from "./use-focus-return.js";

export interface ConfirmBodyProps {
	copy: ConfirmCopy;
	busy?: boolean;
	// The confirm button stays off, e.g. until a choice in `children` differs from the current one.
	disabled?: boolean;
	onConfirm: (event: MouseEvent<HTMLButtonElement>) => void;
	onCancel: () => void;
	// Extra controls above the buttons, such as a status picker.
	children?: ReactNode;
}

// One sentence on what happens, the action repeated as a verb, and the way out. The focus moves in (to the
// way out for a destructive action) and back on close; Escape closes it unless the action is running.
export const ConfirmBody = (props: ConfirmBodyProps) => {
	const { copy, busy = false } = props;
	const confirmRef = useRef<HTMLButtonElement>(null);
	const dismissRef = useRef<HTMLButtonElement>(null);
	const cancel = () => {
		if (!busy) {
			props.onCancel();
		}
	};

	useFocusReturn(copy.destructive ? dismissRef : confirmRef);
	useOverlayEscape(true, cancel);

	return (
		<div className="space-y-2">
			{props.children}
			<p className="text-xs leading-relaxed">{copy.sentence}</p>
			<div className="flex flex-wrap gap-2">
				<Button
					ref={confirmRef}
					tone={copy.destructive ? "danger" : "primary"}
					loading={busy}
					disabled={props.disabled}
					onClick={props.onConfirm}
				>
					{copy.confirm}
				</Button>
				<Button ref={dismissRef} tone="ghost" disabled={busy} onClick={cancel}>
					{copy.dismiss}
				</Button>
			</div>
		</div>
	);
};
