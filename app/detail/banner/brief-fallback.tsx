// On today's card, when the briefer's card is not there: why the brief failed, and «Разобрать заново» to write it
// again (ADR 0069). Absent while a brief is being written.
import {
	type DecisionBrief,
	failedBrief,
	preparingBrief,
} from "../../../src/ui/index.js";
import { Button } from "../../shared/index.js";
import { useBriefAgain } from "./use-brief-again.js";

export const BriefFallback = (props: { brief: DecisionBrief }) => {
	const again = useBriefAgain(props.brief.taskKey);
	const failed = failedBrief(props.brief.owner);

	if (preparingBrief(props.brief.owner)) {
		return <p className="text-xs text-muted-foreground">Готовлю разбор…</p>;
	}

	return (
		<div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
			{failed && <span className="min-w-0 break-words">{failed}</span>}
			<Button
				loading={again.busy}
				disabled={again.busy}
				title="Задача будет прочитана ещё раз, разбор напишется с нуля"
				onClick={again.run}
			>
				Разобрать заново
			</Button>
			{again.error && <span className="text-destructive">{again.error}</span>}
		</div>
	);
};
