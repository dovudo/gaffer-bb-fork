import { useState } from "react";
import {
	AcceptLook,
	type AcceptResult,
	type AcceptRow,
	LOOK_REASON,
	lookOf,
} from "../../src/ui/index.js";
import {
	Button,
	ClampedText,
	PillTone,
	pillClass,
	TaskLink,
} from "../shared/index.js";
import { AcceptOptions } from "./accept-options.js";
import { AcceptResultLine } from "./accept-result.js";
import type { Choice } from "./bulk.js";

// One waiting task in one compact row: the key and the question on one line, the picked option as a chip with
// what it leads to under it, «Изменить ▾» for the others in place, why to look himself, and the last run's result.
// Every cut line is read whole on hover.
export const AcceptRowView = (props: {
	row: AcceptRow;
	choice: Choice;
	result: AcceptResult | undefined;
	busy: boolean;
	onChoose: (next: Partial<Choice>) => void;
	onRetry: () => void;
}) => {
	const { row, choice } = props;
	const [menu, setMenu] = useState(false);
	const option = row.options[choice.index];
	const look = lookOf(row, choice.index);
	const open = look === AcceptLook.Open;

	return (
		<li className="flex items-start gap-2 border-b border-border py-2 last:border-b-0">
			<input
				type="checkbox"
				aria-label={`Применить ответ для ${row.key}`}
				className="mt-0.5 shrink-0"
				checked={choice.checked && !open}
				disabled={props.busy || open}
				onChange={() => props.onChoose({ checked: !choice.checked })}
			/>
			<div className="min-w-0 flex-1 space-y-1">
				<p className="flex min-w-0 items-baseline gap-1.5">
					<TaskLink taskKey={row.key} />
					<ClampedText
						text={row.question}
						clamp="truncate"
						className="min-w-0 flex-1"
					/>
				</p>
				<div className="flex min-w-0 items-center gap-1.5">
					<span
						className={`${pillClass(look ? PillTone.Amber : PillTone.Sky, 1, true)} min-w-0 max-w-full`}
					>
						<ClampedText
							text={option?.label ?? "—"}
							clamp="truncate"
							className="min-w-0"
						/>
					</span>
					{row.options.length > 1 && (
						<Button
							tone="ghost"
							className="shrink-0"
							aria-expanded={menu}
							disabled={props.busy}
							onClick={() => setMenu(!menu)}
						>
							Изменить ▾
						</Button>
					)}
				</div>
				{option?.outcome && (
					<ClampedText
						text={option.outcome}
						clamp="truncate"
						className="block text-muted-foreground"
					/>
				)}
				{look && (
					<p className="text-amber-500">
						{LOOK_REASON[look]}{" "}
						{open && <TaskLink taskKey={row.key}>Откройте задачу</TaskLink>}
					</p>
				)}
				{menu && (
					<AcceptOptions
						row={row}
						picked={choice.index}
						onPick={(index) => {
							props.onChoose({
								index,
								checked: lookOf(row, index) !== AcceptLook.Open,
							});
							setMenu(false);
						}}
					/>
				)}
				<AcceptResultLine
					result={props.result}
					busy={props.busy}
					onRetry={props.onRetry}
				/>
			</div>
		</li>
	);
};
