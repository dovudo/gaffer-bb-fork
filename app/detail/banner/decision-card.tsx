// The decision card of a task under "Needs you": the briefer's card once its brief of this stop is ready
// (ADR 0069), today's card until then and when there is none.
import { type DecisionBrief, readyBrief } from "../../../src/ui/index.js";
import { BriefedCard } from "./briefed-card.js";
import { TodayCard } from "./today-card.js";
import type { BannerFacts } from "./types.js";

export const DecisionCard = (props: BannerFacts & { brief: DecisionBrief }) => {
	const owner = readyBrief(props.brief.owner);

	return owner ? (
		<BriefedCard
			key={JSON.stringify(owner)}
			{...props}
			owner={owner}
			since={props.brief.owner?.since ?? null}
		/>
	) : (
		<TodayCard {...props} />
	);
};
