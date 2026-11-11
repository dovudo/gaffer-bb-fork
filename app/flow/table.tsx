import { durationText, LANES, throughputText } from "../../src/ui/index.js";
import { useFlowStats } from "../shared/index.js";

const cell = "px-3 py-1 text-right tabular-nums";

// "Flow, last 14 days" on the Activity view: per lane the cards now, the usual and the slow (85th
// percentile) time in the lane, and how many visits that rests on. No chart (ADR 0061).
export const FlowTable = () => {
	const stats = useFlowStats();

	if (stats === null || stats.lanes.length === 0) {
		return null;
	}

	const span = (ms: number | null) => (ms === null ? "–" : durationText(ms));

	return (
		<section
			aria-label="Flow"
			className="border-b border-border px-4 py-3 text-xs"
		>
			<h2 className="mb-1 font-medium">Flow, last {stats.days} days</h2>
			<table className="w-full max-w-xl">
				<thead className="text-muted-foreground">
					<tr>
						<th className="px-3 py-1 text-left font-normal">Lane</th>
						<th className={`${cell} font-normal`}>Now</th>
						<th className={`${cell} font-normal`}>Avg</th>
						<th className={`${cell} font-normal`}>p85</th>
						<th className={`${cell} font-normal`}>Visits</th>
					</tr>
				</thead>
				<tbody>
					{stats.lanes.map((lane) => (
						<tr key={lane.lane}>
							<td className="px-3 py-1">
								{LANES.find((entry) => entry.id === lane.lane)?.title}
							</td>
							<td className={cell}>{lane.wip}</td>
							<td className={cell}>{span(lane.avgMs)}</td>
							<td className={cell}>{span(lane.p85Ms)}</td>
							<td className={cell}>{lane.visits}</td>
						</tr>
					))}
				</tbody>
			</table>
			<p className="mt-1 px-3 text-muted-foreground">
				Throughput: {throughputText(stats.throughput)}
			</p>
		</section>
	);
};
