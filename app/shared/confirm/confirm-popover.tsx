import { useLayoutEffect, useRef, useState } from "react";
import { ConfirmBody, type ConfirmBodyProps } from "./confirm-body.js";

// The confirmation as a small popover under its button: the parent is the button's `relative` wrapper,
// whose outside clicks close it (useOutsideClose). It opens to the left when the right edge would be cut.
export const ConfirmPopover = (props: ConfirmBodyProps) => {
	const box = useRef<HTMLDivElement>(null);
	const [flip, setFlip] = useState(false);

	useLayoutEffect(() => {
		const rect = box.current?.getBoundingClientRect();

		if (rect && rect.right > window.innerWidth - 8) {
			setFlip(true);
		}
	}, []);

	return (
		<div
			ref={box}
			role="dialog"
			aria-label={props.copy.confirm}
			className={`absolute top-full z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-popover p-3 text-popover-foreground shadow-lg ${flip ? "right-0" : "left-0"}`}
		>
			<ConfirmBody {...props} />
		</div>
	);
};
