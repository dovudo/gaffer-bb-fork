import type { LaneId } from "../../src/ui/index.js";
import { laneAvgText, laneAvgTip } from "../../src/ui/index.js";
import { useFlowStats } from "../shared/index.js";

// The muted "avg 2 h" beside a lane's count; its tooltip gives the p85 and the number of visits.
export const LaneAvg = (props: { lane: LaneId }) => {
	const stats = useFlowStats();
	const flow = stats?.lanes.find((entry) => entry.lane === props.lane);
	const text = laneAvgText(flow);

	if (text === null) {
		return null;
	}

	return (
		<span
			title={laneAvgTip(flow, stats?.days ?? 0)}
			className="text-[11px] font-normal text-muted-foreground"
		>
			{text}
		</span>
	);
};
