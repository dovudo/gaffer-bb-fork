// Small parts of a Hermes card: Hermes' reply, the other decisions, the owner's own steps, the text box.
import type { HermesCardData } from "../../../src/board/contract-hermes.js";
import { SEND_BOX, sendOnEnter } from "../../shared/index.js";

export const HermesReply = (props: { view: HermesCardData }) => {
	const { reply, replyClipped, error } = props.view.followUp;

	return reply || error ? (
		<div className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded border border-border bg-background/70 p-2 text-xs">
			{error ? `Ошибка: ${error}\n` : ""}
			{replyClipped ? "…" : ""}
			{reply}
		</div>
	) : null;
};

// Every decision after the first as one compact row: its question and a picker of its options.
export const ExtraDecisions = (props: {
	view: HermesCardData;
	picks: Record<string, number>;
	onPick: (id: string, index: number) => void;
}) => (
	<div className="space-y-1">
		{props.view.decisions.slice(1).map((item) => (
			<label
				key={item.id}
				className="flex flex-wrap items-center gap-2 text-xs"
			>
				<span className="text-muted-foreground">{item.question}</span>
				<select
					className="rounded-md border border-border bg-transparent px-2 py-1 text-xs"
					value={props.picks[item.id] ?? item.defaultIndex}
					onChange={(event) =>
						props.onPick(item.id, Number(event.target.value))
					}
				>
					{item.options.map((label, index) => (
						<option key={label} value={index}>
							{label}
							{index === item.defaultIndex ? " (рекомендую)" : ""}
						</option>
					))}
				</select>
			</label>
		))}
	</div>
);

export const UserActions = (props: { actions: readonly string[] }) =>
	props.actions.length === 0 ? null : (
		<div className="text-xs">
			<p className="text-muted-foreground">Сделать самому:</p>
			<ul className="list-disc pl-4">
				{props.actions.map((line) => (
					<li key={line}>{line}</li>
				))}
			</ul>
		</div>
	);

export const AnswerBox = (props: {
	text: string;
	onText: (text: string) => void;
	onSend: () => void;
}) => (
	<textarea
		aria-label="Ваш ответ Hermes"
		rows={2}
		className={`${SEND_BOX} w-full`}
		placeholder="Ответ Hermes… Enter отправляет, Shift+Enter — новая строка"
		value={props.text}
		onChange={(event) => props.onText(event.target.value)}
		onKeyDown={sendOnEnter(props.onSend)}
	/>
);
