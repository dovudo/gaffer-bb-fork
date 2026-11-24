import {
	AcceptLook,
	type AcceptRow,
	CHECK_YOURSELF,
	lookOf,
} from "../../src/ui/index.js";
import { ClampedText } from "../shared/index.js";

// What an option the owner should look at says next to its label.
const TAG: Readonly<Record<AcceptLook, string>> = {
	[AcceptLook.Confirm]: CHECK_YOURSELF,
	[AcceptLook.Budget]: "бюджет",
	[AcceptLook.Goal]: "цель",
	[AcceptLook.Open]: "из панели задачи",
};

// «Изменить ▾» opened: every option of the row in place, under it (no popover to cover the next row), each with
// what it leads to; the picked one is pressed.
export const AcceptOptions = (props: {
	row: AcceptRow;
	picked: number;
	onPick: (index: number) => void;
}) => (
	<ul className="space-y-1" aria-label={`Варианты для ${props.row.key}`}>
		{props.row.options.map((option, index) => {
			const look = lookOf(props.row, index);

			return (
				<li key={option.label}>
					<button
						type="button"
						aria-pressed={index === props.picked}
						onClick={() => props.onPick(index)}
						className={`flex w-full min-w-0 flex-col gap-0.5 rounded-md border px-2 py-1 text-left hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${index === props.picked ? "border-foreground/40 bg-accent" : "border-border"}`}
					>
						<span className="flex min-w-0 items-center gap-1.5 font-medium">
							<span className="min-w-0 flex-1 break-words">{option.label}</span>
							{index === props.row.recommended && (
								<span className="shrink-0 text-[10px] text-emerald-600">
									рекомендую
								</span>
							)}
							{look && (
								<span className="shrink-0 text-[10px] text-amber-500">
									{TAG[look]}
								</span>
							)}
						</span>
						{option.outcome && (
							<ClampedText
								text={option.outcome}
								clamp="line-clamp-2"
								className="text-muted-foreground"
								inControl
							/>
						)}
					</button>
				</li>
			);
		})}
	</ul>
);
