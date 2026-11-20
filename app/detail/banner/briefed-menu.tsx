// "⋯" of the briefer's card: the message the agent gets with the picked option (shown and editable), «Разобрать
// заново», «Всегда так» (ADR 0077), and every action of the stage.
import type { BriefOption } from "../../../src/ui/index.js";
import { Button, SEND_BOX } from "../../shared/index.js";
import { DecisionMore } from "./decision-folds.js";

export const BriefedMenu = (props: {
	// The picked option's message; null when the pick sends the agent no text.
	message: string | null;
	onMessage: (message: string) => void;
	stage: readonly BriefOption[];
	busy: string | null;
	again: { busy: boolean; error: string | null; run: () => void };
	// «Всегда так»: answer with the picked option and propose the rule (ADR 0077); null when no rule may take it.
	always: (() => void) | null;
	onRun: (option: BriefOption) => void;
}) => (
	<div className="space-y-2 rounded border border-border bg-background/60 p-2 text-xs">
		<div className="space-y-1">
			<p className="font-medium">Сообщение агенту</p>
			{props.message === null ? (
				<p className="text-muted-foreground">
					Этот вариант не передаёт агенту текст.
				</p>
			) : (
				<textarea
					aria-label="Сообщение агенту"
					rows={6}
					className={`${SEND_BOX} w-full`}
					value={props.message}
					onChange={(event) => props.onMessage(event.target.value)}
				/>
			)}
		</div>
		<div className="flex flex-wrap items-center gap-2">
			<Button
				loading={props.again.busy}
				disabled={props.again.busy}
				title="Задача будет прочитана ещё раз, разбор напишется с нуля"
				onClick={props.again.run}
			>
				Разобрать заново
			</Button>
			<Button
				disabled={props.busy !== null || props.always === null}
				title={
					props.always === null
						? "Об этом Gaffer всегда спрашивает: правило не поможет"
						: "Ответить выбранным вариантом и предложить правило на будущее"
				}
				onClick={() => props.always?.()}
			>
				Всегда так
			</Button>
			{props.again.error && (
				<span className="text-destructive">{props.again.error}</span>
			)}
		</div>
		<DecisionMore options={props.stage} busy={props.busy} onRun={props.onRun} />
	</div>
);
