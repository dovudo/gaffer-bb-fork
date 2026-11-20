import { useState } from "react";
import {
	type AcceptResult,
	type AcceptRow,
	AcceptState,
	CHECK_YOURSELF,
} from "../../src/ui/index.js";
import { RuleOfferLine } from "../rules/index.js";
import { Button, CONTROL, TaskLink } from "../shared/index.js";

const ResultLine = (props: { result: AcceptResult | undefined }) => {
	const { result } = props;

	if (!result) {
		return null;
	}

	if (result.state === AcceptState.Refused) {
		return <p className="text-destructive">Не применено: {result.reason}</p>;
	}

	return result.state === AcceptState.Done ? (
		<p className="text-emerald-500">Готово</p>
	) : (
		<p className="text-muted-foreground">Применяю…</p>
	);
};

// One waiting task: the box applies the recommended option; the picker answers this row alone with any option.
export const AcceptRowView = (props: {
	row: AcceptRow;
	checked: boolean;
	result: AcceptResult | undefined;
	busy: boolean;
	onToggle: () => void;
	onAnswer: (index: number) => void;
}) => {
	const { row, result } = props;
	const [picked, setPicked] = useState(row.recommended);
	const best = row.options[row.recommended];
	const done = result?.state === AcceptState.Done;
	const pickedLabel = row.options[picked]?.label;

	return (
		<li className="flex gap-2 border-b border-border py-2 last:border-b-0">
			<input
				type="checkbox"
				aria-label={`Применить рекомендацию для ${row.key}`}
				className="mt-0.5"
				checked={props.checked && !done}
				disabled={props.busy || done}
				onChange={props.onToggle}
			/>
			<div className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
				<p>
					<TaskLink taskKey={row.key} /> {row.question}
				</p>
				{best && (
					<p className="text-muted-foreground">
						Рекомендую: <span className="text-foreground">{best.label}</span>
						{best.outcome ? ` — ${best.outcome}` : ""}
						{best.confirm && (
							<span className="ml-1 text-amber-500">· {CHECK_YOURSELF}</span>
						)}
					</p>
				)}
				<div className="flex min-w-0 max-w-full items-center gap-1">
					{/* A long option is cut with an ellipsis and read in full from the title, so the panel never
					widens (seen on a Hermes row). */}
					<select
						aria-label={`Вариант для ${row.key}`}
						title={pickedLabel}
						className={`${CONTROL} min-w-0 max-w-full flex-1 truncate`}
						value={picked}
						disabled={props.busy || done}
						onChange={(event) => setPicked(Number(event.target.value))}
					>
						{row.options.map((option, index) => (
							<option key={option.label} value={index}>
								{option.label}
								{option.confirm ? ` (${CHECK_YOURSELF})` : ""}
							</option>
						))}
					</select>
					<Button
						className="shrink-0"
						disabled={props.busy || done}
						onClick={() => props.onAnswer(picked)}
					>
						Ответить
					</Button>
				</div>
				<ResultLine result={result} />
				{done && <RuleOfferLine taskKey={row.key} />}
			</div>
		</li>
	);
};
