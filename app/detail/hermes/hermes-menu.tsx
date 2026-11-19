// "⋯" of a Hermes card: open the session, have Hermes re-check, close it as Hermes' own buttons do.
import type { ReactNode } from "react";
import { HermesAct } from "../../../src/hermes/act-types.js";
import { Button, ConfirmButton } from "../../shared/index.js";
import type { HermesCalls } from "./use-hermes.js";

const ITEMS: {
	act: HermesAct;
	label: string;
	consequence: string;
	confirm: boolean;
}[] = [
	{
		act: HermesAct.Open,
		label: "Открыть сессию Hermes",
		consequence: "Чат этой сессии откроется в BB.",
		confirm: false,
	},
	{
		act: HermesAct.Recheck,
		label: "Перепроверить",
		consequence: "Hermes заново разберёт эту задачу; карточка обновится сама.",
		confirm: false,
	},
	{
		act: HermesAct.Snooze,
		label: "Отложить на 12 ч",
		consequence: "Карточка уйдёт из «Нужны вы» и вернётся через 12 часов.",
		confirm: false,
	},
	{
		act: HermesAct.Dismiss,
		label: "Не нужно",
		consequence: "Задача закроется в Hermes и в Gaffer как ненужная.",
		confirm: true,
	},
	{
		act: HermesAct.Done,
		label: "Сделано",
		consequence: "Задача закроется в Hermes и в Gaffer как сделанная.",
		confirm: true,
	},
];

export const HermesMenu = (props: {
	calls: HermesCalls;
	// The message editor, when the card has a message to send.
	children?: ReactNode;
}) => (
	<div className="space-y-2 rounded border border-border bg-background/60 p-2 text-xs">
		{props.children}
		<div className="flex flex-wrap items-center gap-2">
			{ITEMS.map((item) =>
				item.confirm ? (
					<ConfirmButton
						key={item.act}
						confirm
						label={item.label}
						consequence={item.consequence}
						loading={props.calls.busy === item.act}
						disabled={props.calls.busy !== null}
						onClick={() => void props.calls.act(item.act)}
					/>
				) : (
					<Button
						key={item.act}
						loading={props.calls.busy === item.act}
						disabled={props.calls.busy !== null}
						title={item.consequence}
						onClick={() => void props.calls.act(item.act)}
					>
						{item.label}
					</Button>
				),
			)}
		</div>
	</div>
);
