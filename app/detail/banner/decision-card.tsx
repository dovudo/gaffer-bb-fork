// The decision card of a task under "Needs you" (owner's contract, 2026-11-17): what happened, one question,
// a few options with their consequences, the answer box, and the rest folded. The button row keeps room for
// a third button.
import { useState } from "react";
import {
	type BriefOption,
	type DecisionBrief,
	OptionRun,
	retryLine,
	type Submission,
	SubmitCall,
	submission,
} from "../../../src/ui/index.js";
import { formatTime, RelativeTime } from "../../shared/index.js";
import { DecisionActions } from "./decision-actions.js";
import { DecisionChoices } from "./decision-choices.js";
import { DecisionDetails, DecisionMore } from "./decision-folds.js";
import type { BannerFacts } from "./types.js";
import { useDecisionRun } from "./use-decision-run.js";

const HEADING =
	"text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

const optionCall = (option: BriefOption): Submission | null =>
	option.run === OptionRun.Effect && !option.needsText
		? { call: SubmitCall.Effect, effect: option.effect }
		: null;

export const DecisionCard = (props: BannerFacts & { brief: DecisionBrief }) => {
	const { brief } = props;
	const run = useDecisionRun(props.actions);
	const [selected, setSelected] = useState<string | null>(brief.recommendedId);
	const [text, setText] = useState("");
	const radios =
		brief.freeText ||
		brief.options.some((option) => option.run === OptionRun.Choice);
	const send = async (sent: Submission | null, which: string) => {
		if (sent && run.busy === null && (await run.send(sent, which))) {
			setText("");
		}
	};
	const submit = () => void send(submission(brief, selected, text), "submit");
	const retry = retryLine(brief.retry, formatTime);

	return (
		<section className="mx-4 mb-3 space-y-3 rounded-md border-2 border-amber-400/60 bg-amber-400/10 p-3 text-sm">
			<div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium uppercase tracking-wide text-amber-600">
				<span>{brief.label}</span>
				<span className="normal-case text-muted-foreground">
					{brief.blocking !== null &&
						(brief.blocking ? "блокирует задачу · " : "не блокирует · ")}
					{brief.askedAt !== null && <RelativeTime at={brief.askedAt} />}
				</span>
			</div>
			{brief.happened.length > 0 && (
				<div className="space-y-1">
					<p className={HEADING}>Что произошло</p>
					<ul className="list-disc space-y-0.5 pl-4 text-xs">
						{brief.happened.map((line) => (
							<li key={line}>{line}</li>
						))}
					</ul>
				</div>
			)}
			<div className="space-y-1">
				<p className={HEADING}>Что решить</p>
				<p className="whitespace-pre-wrap font-medium">{brief.question}</p>
				{brief.why && (
					<p className="text-xs text-muted-foreground">{brief.why}</p>
				)}
				{retry && <p className="text-xs text-muted-foreground">{retry}</p>}
			</div>
			{radios && (
				<DecisionChoices
					brief={brief}
					selected={selected}
					onSelect={setSelected}
					text={text}
					onText={setText}
					onSend={submit}
				/>
			)}
			<DecisionActions
				facts={props}
				brief={brief}
				radios={radios}
				selected={selected}
				text={text}
				busy={run.busy}
				onSubmit={submit}
				onOption={(option) => void send(optionCall(option), option.id)}
			/>
			{run.error && <p className="text-xs text-destructive">{run.error}</p>}
			{run.note && <p className="text-xs text-muted-foreground">{run.note}</p>}
			<DecisionMore
				options={brief.more}
				busy={run.busy}
				onRun={(option) => void send(optionCall(option), option.id)}
			/>
			<DecisionDetails reason={brief.folded.reason} />
		</section>
	);
};
