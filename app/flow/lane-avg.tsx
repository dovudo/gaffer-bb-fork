import {
	bannerOf,
	type LaneId,
	laneAvgTip,
	laneFigure,
} from "../../src/ui/index.js";
import { useFlowStats } from "../shared/index.js";

// The one wait figure beside a lane's count (phase E): in the lane that holds the work up, how long its cards wait,
// in amber (its tooltip is the bottleneck's sentence, ADR 0061); elsewhere the muted "avg 2 h" (its tooltip gives
// the p85 and the number of visits).
export const LaneAvg = (props: { lane: LaneId }) => {
	const stats = useFlowStats();
	const flow = stats?.lanes.find((entry) => entry.lane === props.lane);
	const bottleneck = stats?.bottleneck ?? null;
	const figure = laneFigure(flow, bottleneck, props.lane);

	if (figure === null) {
		return null;
	}

	return (
		<span
			title={
				figure.hot
					? bannerOf(bottleneck)?.text
					: laneAvgTip(flow, stats?.days ?? 0)
			}
			className={`truncate whitespace-nowrap text-[11px] font-normal ${figure.hot ? "text-amber-500" : "text-muted-foreground"}`}
		>
			{figure.text}
		</span>
	);
};
