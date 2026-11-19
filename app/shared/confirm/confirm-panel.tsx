import { ConfirmBody, type ConfirmBodyProps } from "./confirm-body.js";

// The confirmation inline, under the control that opened it (a menu choice, a stop button, a drop).
export const ConfirmPanel = (props: ConfirmBodyProps) => (
	<div
		role="dialog"
		aria-label={props.copy.confirm}
		className="rounded-md border border-border bg-popover p-3 text-popover-foreground"
	>
		<ConfirmBody {...props} />
	</div>
);
