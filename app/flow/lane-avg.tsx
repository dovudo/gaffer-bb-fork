import {
	bannerOf,
	type LaneId,
	laneAvgText,
	laneAvgTip,
	laneWaitText,
} from "../../src/ui/index.js";
import { useFlowStats } from "../shared/index.js";

// The muted "avg 2 h" beside a lane's count (its tooltip gives the p85 and the number of visits) and, in the lane
// that holds the work up, how long its cards wait (ADR 0061: this replaced the banner above the board).
export const LaneAvg = (props: { lane: LaneId }) => {
	const stats = useFlowStats();
	const flow = stats?.lanes.find((entry) => entry.lane === props.lane);
	const text = laneAvgText(flow);
	const bottleneck = stats?.bottleneck ?? null;
	const wait = laneWaitText(bottleneck, props.lane);

	return (
		<>
			{text !== null && (
				<span
					title={laneAvgTip(flow, stats?.days ?? 0)}
					className="whitespace-nowrap text-[11px] font-normal text-muted-foreground"
				>
					{text}
				</span>
			)}
			{wait !== null && (
				<span
					title={bannerOf(bottleneck)?.text}
					className="whitespace-nowrap text-[11px] font-normal text-amber-500 @max-[480px]:hidden"
				>
					· {wait}
				</span>
			)}
		</>
	);
};
