import type { StageVisit } from "../store/index.js";
import { durationText } from "../ui/flow-text.js";
import { LANES, LaneId } from "../ui/lane-table.js";
import { DAY_MS } from "./flow-time.js";
import type { Bottleneck, FlowStats, LaneFlow } from "./schema-flow.js";

const P85 = 0.85;
// A lane stands out only with at least this many cards that have waited at least this long.
export const MIN_CARDS = 2;
export const MIN_WAIT_MS = 30 * 60_000;
// Where work can pile up, in the order a tie is settled: the owner is the usual constraint.
const CANDIDATES: readonly LaneId[] = [
	LaneId.NeedsYou,
	LaneId.Review,
	LaneId.Start,
	LaneId.Waiting,
	LaneId.Pr,
	LaneId.Checking,
	LaneId.Working,
	LaneId.Planning,
];

const mean = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length;

// Nearest rank over the sorted spans.
const percentile = (sorted: readonly number[], share: number) =>
	sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)] ??
	0;

const lanesOf = (visits: readonly StageVisit[], since: number): LaneFlow[] =>
	LANES.flatMap((lane): LaneFlow[] => {
		const inLane = visits.filter((visit) => visit.lane === lane.id);
		const wip = inLane.filter((visit) => visit.leftAt === null).length;
		const spans = inLane
			.flatMap((visit) =>
				visit.leftAt !== null && visit.leftAt >= since
					? [visit.leftAt - visit.enteredAt]
					: [],
			)
			.sort((left, right) => left - right);

		if (wip === 0 && spans.length === 0) {
			return [];
		}

		return [
			{
				lane: lane.id,
				wip,
				avgMs: spans.length > 0 ? Math.round(mean(spans)) : null,
				p85Ms: spans.length > 0 ? percentile(spans, P85) : null,
				visits: spans.length,
			},
		];
	});

// Tasks that entered done in the window, per day.
const throughputOf = (
	visits: readonly StageVisit[],
	since: number,
	days: number,
) =>
	Math.round(
		(visits.filter(
			(visit) => visit.lane === LaneId.Done && visit.enteredAt >= since,
		).length /
			days) *
			100,
	) / 100;

const titleOf = (lane: LaneId) =>
	LANES.find((entry) => entry.id === lane)?.title ?? lane;

// The open visit's lane as the board shows it: a task that waits on the owner in another stage (a triage
// proposal, an effect that threw) is in Needs you, as groupByLane puts it.
const shownLane = (visit: StageVisit, ownerWaiters: ReadonlySet<string>) =>
	ownerWaiters.has(visit.taskId) ? LaneId.NeedsYou : visit.lane;

// The candidate lane with the largest cards x wait; a wait is the longer of the lane's average over the
// window and the average age of the cards in it now. `slotWaiters` are the To start tasks that wait for a
// free slot: the others wait for something else (a blocker, a manual queue) and are not the limit's doing.
const bottleneckOf = (
	visits: readonly StageVisit[],
	lanes: readonly LaneFlow[],
	now: number,
	waiters: {
		slotWaiters: ReadonlySet<string>;
		ownerWaiters: ReadonlySet<string>;
	},
): Bottleneck => {
	const { slotWaiters, ownerWaiters } = waiters;
	let best: {
		lane: LaneId;
		cards: number;
		waitMs: number;
		score: number;
	} | null = null;

	for (const lane of CANDIDATES) {
		const waiting = visits.filter(
			(visit) =>
				visit.leftAt === null &&
				shownLane(visit, ownerWaiters) === lane &&
				(lane !== LaneId.Start || slotWaiters.has(visit.taskId)),
		);

		if (waiting.length < MIN_CARDS) {
			continue;
		}

		const ages = waiting.map((visit) => now - visit.enteredAt);
		const usual = lanes.find((entry) => entry.lane === lane)?.avgMs ?? 0;
		const waitMs = Math.max(usual, mean(ages));
		const score = waiting.length * waitMs;

		if (waitMs >= MIN_WAIT_MS && (best === null || score > best.score)) {
			best = { lane, cards: waiting.length, waitMs, score };
		}
	}

	if (best === null) {
		return null;
	}

	const { lane, cards, waitMs } = best;
	const reason =
		lane === LaneId.Start
			? `To start: ${cards} tasks wait for a free slot, on average ${durationText(waitMs)}`
			: `${titleOf(lane)}: ${cards} cards waiting on average ${durationText(waitMs)}`;

	return { lane, reason, cards, waitMs: Math.round(waitMs) };
};

// The flow numbers of ADR 0061 from stage visits: per lane, per project and the bottleneck hint.
// `ownerWaiters` are the tasks the board shows under Needs you outside an attention stage, so the bottleneck
// line counts the cards the lane and the "Needs you" chip count.
export const flowStatsOf = (input: {
	visits: readonly StageVisit[];
	now: number;
	days: number;
	slotWaiters: ReadonlySet<string>;
	ownerWaiters?: ReadonlySet<string>;
}): FlowStats => {
	const { visits, now, days } = input;
	const since = now - days * DAY_MS;
	const lanes = lanesOf(visits, since);
	const projects = [...new Set(visits.map((visit) => visit.projectId))].map(
		(projectId) => {
			const own = visits.filter((visit) => visit.projectId === projectId);

			return {
				trackerId: projectId,
				prefix: own[0]?.prefix ?? projectId,
				throughput: throughputOf(own, since, days),
				lanes: lanesOf(own, since),
			};
		},
	);

	return {
		days,
		lanes,
		throughput: throughputOf(visits, since, days),
		projects,
		bottleneck: bottleneckOf(visits, lanes, now, {
			slotWaiters: input.slotWaiters,
			ownerWaiters: input.ownerWaiters ?? new Set(),
		}),
	};
};
