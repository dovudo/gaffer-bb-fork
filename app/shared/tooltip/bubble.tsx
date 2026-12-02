import { useLayoutEffect, useRef, useState } from "react";
import { TOOLTIP_MAX_WIDTH, tooltipPlace } from "../../../src/ui/index.js";

type Place = { top: number; left: number };

// The tooltip itself: the full text in a small popover card under (or above) its line, inside the viewport,
// wrapping at TOOLTIP_MAX_WIDTH. It never takes the pointer, so it cannot cover what it describes. It is
// rendered in place with `position: fixed`; a containment or transform above it moves the origin, so the
// first frame (hidden, at 0/0) measures that origin and the place is set relative to it.
export const TooltipBubble = (props: {
	id: string;
	anchor: HTMLElement | null;
	text: string;
}) => {
	const ref = useRef<HTMLDivElement>(null);
	const [place, setPlace] = useState<Place | null>(null);
	const { anchor } = props;

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new text resizes the bubble, so it is placed again
	useLayoutEffect(() => {
		const tip = ref.current;
		const view = anchor?.ownerDocument.defaultView;

		if (!tip || !anchor || !view) {
			return;
		}

		// Where top/left 0 would put it: the box now, less the offsets it already has.
		const box = tip.getBoundingClientRect();
		const originTop = box.top - (Number.parseFloat(tip.style.top) || 0);
		const originLeft = box.left - (Number.parseFloat(tip.style.left) || 0);
		const next = tooltipPlace(
			anchor.getBoundingClientRect(),
			{ width: tip.offsetWidth, height: tip.offsetHeight },
			{ width: view.innerWidth, height: view.innerHeight },
		);

		setPlace({ top: next.top - originTop, left: next.left - originLeft });
	}, [anchor, props.text]);

	return (
		<span
			ref={ref}
			id={props.id}
			role="tooltip"
			style={{
				top: place?.top ?? 0,
				left: place?.left ?? 0,
				maxWidth: `min(${TOOLTIP_MAX_WIDTH}px, calc(100vw - 16px))`,
				visibility: place === null ? "hidden" : "visible",
			}}
			className="pointer-events-none fixed z-[1000] block w-max whitespace-pre-wrap break-words rounded-md border border-border bg-popover px-2.5 py-1.5 text-left text-xs font-normal leading-snug text-popover-foreground shadow-md [-webkit-line-clamp:unset]"
		>
			{props.text}
		</span>
	);
};
