import { type StripTarget, stripTargets } from "../../src/ui/index.js";
import { StatusIcon, useBoardLayout } from "../shared/index.js";
import { type DropProps, dropHandlers } from "./column-drop.js";

const targetClass = (target: StripTarget, over: boolean) => {
	const tone = over
		? "border-ring bg-accent ring-1 ring-ring"
		: "border-border bg-muted/30";

	return `flex h-11 w-48 items-center justify-center gap-2 rounded-lg border-2 border-dashed text-xs font-medium transition-opacity ${tone} ${target.enabled ? "" : "opacity-35"}`;
};

// While a card is dragged: a bar at the bottom of the board with drop targets for the terminal lanes
// (stripTargets), so a card reaches Done or Canceled without scrolling to them. A target is the lane's own
// drop (dropHandlers): a cancel still asks first, and a refused target says why in the board's notice.
export const DropStrip = (props: Omit<DropProps, "lane">) => {
	const layout = useBoardLayout();
	const { drag, over } = props.state;

	if (drag === null) {
		return null;
	}

	const targets = stripTargets(layout, props.lanes, drag.from, drag);

	return (
		targets.length > 0 && (
			<div className="pointer-events-auto flex w-full justify-center gap-3 border-t border-border bg-background/95 p-3 shadow-lg">
				{targets.map((target) => (
					<section
						key={target.lane.id}
						aria-label={`Drop into ${target.lane.title}`}
						title={target.refusal ?? undefined}
						{...dropHandlers(
							{ ...props, lane: target.lane },
							target.enabled,
							layout,
						)}
						className={targetClass(target, over === target.lane.id)}
					>
						<StatusIcon icon={target.lane.icon} title={target.lane.title} />
						{target.lane.title}
					</section>
				))}
			</div>
		)
	);
};
