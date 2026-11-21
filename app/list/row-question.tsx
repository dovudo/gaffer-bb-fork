import { waitedRu } from "../../src/ui/index.js";
import { ClampedText } from "../shared/index.js";

// Under a Needs you row: what the task asks the owner (cardQuestion, the board card's line), at most two lines,
// and how long it has waited; the whole question on hover while it is cut.
export const RowQuestion = (props: {
	question: string;
	full: string;
	waitingSince: number | null;
}) => (
	<div className="flex items-start gap-2 pb-1.5 pl-[7.5rem] text-xs text-amber-600">
		<ClampedText
			text={props.question}
			full={props.full}
			clamp="line-clamp-2"
			className="min-w-0 flex-1 break-words"
		/>
		{props.waitingSince !== null && (
			<span className="shrink-0 text-muted-foreground">
				ждёт {waitedRu(props.waitingSince, Date.now())}
			</span>
		)}
	</div>
);
