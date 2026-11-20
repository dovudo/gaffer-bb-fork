// The card's folded parts: every other stage action ("Ещё") and the raw stop reason ("Подробности").
import {
	type BriefOption,
	OptionRun,
	reasonParts,
} from "../../../src/ui/index.js";
import { ConfirmButton, MarkdownBody } from "../../shared/index.js";

const SUMMARY = "cursor-pointer select-none text-muted-foreground";

export const DecisionMore = (props: {
	options: readonly BriefOption[];
	busy: string | null;
	onRun: (option: BriefOption) => void;
}) =>
	props.options.length === 0 ? null : (
		<details className="text-xs">
			<summary className={SUMMARY}>Ещё ({props.options.length})</summary>
			<ul className="mt-2 space-y-1.5">
				{props.options.map((option) => {
					const needsText = option.run === OptionRun.Effect && option.needsText;

					return (
						<li key={option.id} className="flex flex-wrap items-center gap-2">
							<ConfirmButton
								confirm={option.confirm}
								label={option.label}
								consequence={option.consequence}
								tone={option.confirm ? "danger" : "default"}
								loading={props.busy === option.id}
								disabled={props.busy !== null || needsText}
								title={
									needsText
										? "Нужен текст: напишите его в комментарии к задаче"
										: undefined
								}
								onClick={() => props.onRun(option)}
							/>
							<span className="text-muted-foreground">
								{option.consequence}
							</span>
						</li>
					);
				})}
			</ul>
		</details>
	);

export const DecisionDetails = (props: {
	reason: string | null;
	reviewer?: string | null | undefined;
}) =>
	props.reason || props.reviewer ? (
		<details className="text-xs">
			<summary className={SUMMARY}>Подробности</summary>
			<div className="mt-2 space-y-1 rounded border border-border bg-background/60 p-2">
				{props.reviewer && (
					<p className="text-muted-foreground">{props.reviewer}</p>
				)}
				{props.reason &&
					reasonParts(props.reason).map((line) => (
						<MarkdownBody key={line} source={line} />
					))}
			</div>
		</details>
	) : null;
