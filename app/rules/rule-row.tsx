import { useState } from "react";
import type { RuleView } from "../../src/board/contract-rules.js";
import { ALL_PROJECTS, ruleNumber } from "../../src/ui/index.js";
import { Button, ConfirmButton, SEND_BOX, TaskLink } from "../shared/index.js";

const day = (at: number) => new Date(at).toLocaleDateString("ru-RU");

// One rule of «Правила»: its text to edit, where it applies and came from, how often it decided, on or off.
export const RuleRow = (props: {
	rule: RuleView;
	busy: boolean;
	onSave: (text: string) => void;
	onEnable: (enabled: boolean) => void;
	onRemove: () => void;
}) => {
	const { rule } = props;
	const [text, setText] = useState(rule.text);
	const changed = text.trim() !== rule.text;

	return (
		<li className="space-y-1 border-b border-border py-2 last:border-b-0">
			<div className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
				<span className="font-medium text-foreground">
					{ruleNumber(rule.id)}
				</span>
				<span>
					{rule.project ? `Только ${rule.project.prefix}` : ALL_PROJECTS}
				</span>
				<span>
					{rule.sourceTask ? (
						<>
							из <TaskLink taskKey={rule.sourceTask} />
							{rule.sourceAt === null ? "" : `, ${day(rule.sourceAt)}`}
						</>
					) : (
						"вручную"
					)}
				</span>
				<span>применено {rule.uses}</span>
				{rule.wrong > 0 && (
					<span className="text-amber-500">неверно {rule.wrong}</span>
				)}
			</div>
			<textarea
				aria-label={`Текст правила ${ruleNumber(rule.id)}`}
				rows={2}
				className={`${SEND_BOX} w-full ${rule.enabled ? "" : "opacity-60"}`}
				value={text}
				onChange={(event) => setText(event.target.value)}
			/>
			<div className="flex flex-wrap items-center gap-2">
				<label className="flex items-center gap-1">
					<input
						type="checkbox"
						checked={rule.enabled}
						disabled={props.busy}
						onChange={(event) => props.onEnable(event.target.checked)}
					/>
					Включено
				</label>
				{changed && (
					<Button
						tone="primary"
						disabled={props.busy || text.trim() === ""}
						onClick={() => props.onSave(text)}
					>
						Сохранить
					</Button>
				)}
				<ConfirmButton
					confirm
					label="Удалить"
					consequence="Правило удалится; решения, принятые по нему, останутся в задачах."
					tone="ghost"
					disabled={props.busy}
					onClick={props.onRemove}
				/>
			</div>
		</li>
	);
};
