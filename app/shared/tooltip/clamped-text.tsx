import { useRef, useState } from "react";
import { TooltipBubble } from "./bubble.js";
import { controlOf, useClamped, useControlFocus } from "./use-clamped.js";
import { tooltipHandlers, useTooltip } from "./use-tooltip.js";

const FOCUS =
	"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const canHover = (element: HTMLElement) =>
	element.ownerDocument.defaultView?.matchMedia("(hover: hover)").matches ??
	true;

// A line cut by `clamp` (truncate, line-clamp-2) or already cut in code (`full` is the whole text). While it is
// cut, hover or keyboard focus shows the whole text in a tooltip; on a screen without hover a tap opens it in
// place. A line inside a control (`inControl`: a row's button) opens on that control's focus and takes no tab
// stop of its own. `title` is the native hint of a line that is shown whole.
export const ClampedText = (props: {
	text: string;
	full?: string;
	clamp: string;
	className?: string;
	inControl?: boolean;
	title?: string;
}) => {
	const ref = useRef<HTMLSpanElement>(null);
	const tip = useTooltip();
	const [expanded, setExpanded] = useState(false);
	const { text, full } = props;
	const clamped = useClamped(ref, text, full);
	const cut = clamped && !expanded;
	const inControl = props.inControl === true;

	useControlFocus(ref, cut && inControl, tip);

	return (
		<>
			{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the tap opens a cut line only on a screen without hover; the keyboard gets the tooltip on focus */}
			<span
				ref={ref}
				{...(cut ? tooltipHandlers(tip) : {})}
				tabIndex={cut && !inControl ? 0 : undefined}
				title={clamped ? undefined : props.title}
				onClick={(event) => {
					if (cut && !canHover(event.currentTarget)) {
						event.preventDefault();
						event.stopPropagation();
						tip.hide();
						setExpanded(true);
					}
				}}
				className={`${expanded ? "whitespace-normal break-words" : props.clamp} ${cut && !inControl ? FOCUS : ""} ${props.className ?? ""}`}
			>
				{expanded ? (full ?? text) : text}
			</span>
			{cut && tip.open && (
				<TooltipBubble
					id={tip.id}
					anchor={inControl ? controlOf(ref.current) : ref.current}
					text={full ?? text}
				/>
			)}
		</>
	);
};
