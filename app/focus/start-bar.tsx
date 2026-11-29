import type { BoardRow } from "../../src/board/ui.js";
import { Button } from "../shared/index.js";
import type { useStartBulk } from "./use-start-bulk.js";

// The bulk row of «Что начинать»: tick all, «Начать выбранные», «Отложить», and the put-off ones back.
export const StartBar = (props: {
	rows: readonly BoardRow[];
	snoozed: number;
	bulk: ReturnType<typeof useStartBulk>;
	snooze: (proposalIds: readonly string[]) => void;
	unsnooze: () => void;
}) => {
	const { bulk } = props;
	const picked = props.rows.filter((row) => bulk.checked.has(row.key));
	const all = props.rows.length > 0 && picked.length === props.rows.length;
	const none = picked.length === 0 || bulk.running;

	return (
		<div className="flex flex-wrap items-center gap-2 text-xs">
			<label className="flex items-center gap-1">
				<input
					type="checkbox"
					checked={all}
					onChange={() =>
						bulk.setChecked(
							new Set(all ? [] : props.rows.map((row) => row.key)),
						)
					}
				/>
				Все
			</label>
			<Button
				tone="primary"
				loading={bulk.running}
				disabled={none}
				onClick={() => void bulk.start(picked.map((row) => row.key))}
			>
				Начать выбранные{picked.length > 0 ? ` (${picked.length})` : ""}
			</Button>
			<Button
				disabled={none}
				title="Убрать из Фокуса, пока предложение не изменится; на доске задача остаётся"
				onClick={() => {
					props.snooze(
						picked.flatMap((row) => (row.proposal ? [row.proposal.id] : [])),
					);
					bulk.setChecked(new Set());
				}}
			>
				Отложить
			</Button>
			{props.snoozed > 0 && (
				<Button tone="ghost" onClick={props.unsnooze}>
					Отложено: {props.snoozed} · вернуть
				</Button>
			)}
		</div>
	);
};
