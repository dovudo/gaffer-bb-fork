import type { FocusAsk } from "../../src/ui/index.js";
import { ConfirmButton } from "../shared/index.js";

// The question and every option with what it leads to; the recommended one is marked. An option that merges,
// closes or throws work away keeps its second press (ConfirmButton).
export const CardAsk = (props: {
	ask: FocusAsk;
	busy: string | null;
	pick: (index: number) => void;
}) => {
	const { ask } = props;

	return (
		<div className="space-y-2 text-sm">
			<p className="font-medium">{ask.question}</p>
			<ol className="space-y-1.5">
				{ask.choices.map((choice, index) => {
					const recommended = index === ask.recommended;

					return (
						<li
							key={choice.label}
							className={`flex items-start gap-2 rounded-md border p-2 ${recommended ? "border-emerald-500/50 bg-emerald-500/5" : "border-border"}`}
						>
							<ConfirmButton
								confirm={choice.confirm}
								label={choice.label}
								consequence={choice.outcome}
								tone={recommended ? "success" : "default"}
								loading={props.busy === `choice-${index}`}
								disabled={props.busy !== null}
								onClick={() => props.pick(index)}
							/>
							<span className="text-xs text-muted-foreground">
								{recommended && (
									<span className="font-medium text-emerald-600">
										Рекомендую.{" "}
									</span>
								)}
								{choice.outcome}
								{choice.open && " Делается из панели задачи."}
							</span>
						</li>
					);
				})}
			</ol>
			{ask.why && <p className="text-xs text-muted-foreground">{ask.why}</p>}
		</div>
	);
};
