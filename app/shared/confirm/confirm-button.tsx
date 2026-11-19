import { type ComponentProps, useRef, useState } from "react";
import { confirmCopy } from "../../../src/ui/index.js";
import { Button } from "../button.js";
import { useOutsideClose } from "../filter-menu/use-outside-close.js";
import { ConfirmPopover } from "./confirm-popover.js";

// A Button that, with `confirm`, opens a popover first: one sentence on what happens (`consequence`, else
// confirmCopy's for the label or `effect`), the action again, and Cancel. Escape and a click outside close
// it. Without `confirm` it is a plain Button.
export const ConfirmButton = (
	props: Omit<ComponentProps<typeof Button>, "children"> & {
		confirm: boolean;
		label: string;
		consequence?: string;
		effect?: string;
	},
) => {
	const { confirm, label, consequence, effect, onClick, ...rest } = props;
	const [open, setOpen] = useState(false);
	const root = useRef<HTMLSpanElement>(null);
	const close = () => setOpen(false);

	useOutsideClose(open, root, close);

	if (!confirm) {
		return (
			<Button {...rest} onClick={onClick}>
				{label}
			</Button>
		);
	}

	return (
		<span ref={root} className="relative inline-flex">
			<Button
				{...rest}
				aria-haspopup="dialog"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
			>
				{label}
			</Button>
			{open && (
				<ConfirmPopover
					copy={confirmCopy({ label, effect, sentence: consequence })}
					onConfirm={(event) => {
						close();
						onClick?.(event);
					}}
					onCancel={close}
				/>
			)}
		</span>
	);
};
