import type { Question } from "../../src/intake/types.js";
import { MAX_QUESTIONS } from "../../src/ui/index.js";
import { Button } from "../shared/index.js";

// The model's pending question, above the answer box: one button per option (the recommended one first), the
// consequence under each. A click answers with the option's label as a normal message.
export const QuestionCard = (props: {
	question: Question;
	asked: number;
	disabled: boolean;
	onPick: (label: string) => void;
}) => (
	<section
		aria-label="Question from the interviewer"
		className="flex flex-col gap-2 border-t border-border bg-muted/30 p-3"
	>
		<div className="flex items-baseline justify-between gap-2">
			<p className="text-sm font-medium">{props.question.question}</p>
			<span className="shrink-0 text-[11px] text-muted-foreground">
				{props.asked} of up to {MAX_QUESTIONS}
			</span>
		</div>
		<ul className="flex flex-col gap-1.5">
			{props.question.options.map((option, index) => (
				<li key={option.label}>
					<button
						type="button"
						disabled={props.disabled}
						onClick={() => props.onPick(option.label)}
						className="flex w-full flex-col gap-0.5 rounded-md border border-border bg-background px-3 py-2 text-left text-xs transition-colors hover:border-foreground/30 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
					>
						<span className="flex items-center gap-2 font-medium">
							{option.label}
							{index === 0 && (
								<span className="rounded-full bg-emerald-500/10 px-1.5 py-px text-[10px] font-medium text-emerald-500">
									Recommended
								</span>
							)}
						</span>
						<span className="text-muted-foreground">{option.consequence}</span>
					</button>
				</li>
			))}
		</ul>
		<div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
			<span>Or answer in your own words below.</span>
			<Button
				tone="ghost"
				disabled={props.disabled}
				onClick={() => props.onPick("Decide yourself.")}
			>
				Decide yourself
			</Button>
		</div>
	</section>
);
