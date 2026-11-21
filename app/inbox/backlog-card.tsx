import { backlogTitle, verdictLabel } from "../../src/ui/index.js";
import {
	Button,
	ClampedText,
	ConfirmButton,
	TaskLink,
} from "../shared/index.js";
import type { BacklogReviewState } from "./use-backlog-review.js";

// The backlog review's card in the Inbox (ADR 0079): each flagged task with why it looks stale, the evidence
// folded, and «Закрыть» / «Оставить»; nothing is closed without the owner's click.
export const BacklogCard = (props: { state: BacklogReviewState }) => {
	const { card, busy } = props.state;

	if (
		!card ||
		(card.rows.length === 0 && !card.running && card.failed.length === 0)
	) {
		return null;
	}

	return (
		<div className="my-1 rounded border border-border p-2 text-[13px]">
			<div className="flex items-center gap-2">
				<span className="min-w-0 flex-1 truncate font-medium">
					{card.rows.length > 0 ? backlogTitle(card.rows.length) : "Бэклог"}
				</span>
				{card.running && (
					<span className="text-[12px] text-muted-foreground">
						проверка идёт…
					</span>
				)}
				{card.rows.length > 1 && (
					<ConfirmButton
						confirm
						tone="danger"
						disabled={busy}
						label="Закрыть все отмеченные"
						consequence={`Отменятся ${card.rows.length} задач: ${card.rows.map((row) => row.key).join(", ")}.`}
						onClick={() =>
							void props.state.close(card.rows.map((row) => row.taskId))
						}
					/>
				)}
			</div>
			{card.failed.map((item) => (
				<p
					key={item.prefix}
					className="text-[12px] text-muted-foreground"
					title={item.error}
				>
					{item.prefix}: проверка не удалась
				</p>
			))}
			{props.state.notice && (
				<p className="text-[12px] text-muted-foreground">
					{props.state.notice}
				</p>
			)}
			<ul className="flex flex-col divide-y divide-border">
				{card.rows.map((row) => (
					<li key={row.taskId} className="flex flex-col gap-0.5 py-1">
						<div className="flex min-w-0 items-center gap-2">
							<TaskLink taskKey={row.key} />
							<ClampedText
								text={row.title}
								clamp="truncate"
								className="min-w-0 flex-1"
							/>
							<span className="text-[11px] text-muted-foreground">
								{verdictLabel(row.verdict, row.duplicateOf)} · {row.ageDays} дн.
							</span>
							<Button
								tone="danger"
								disabled={busy}
								onClick={() => void props.state.close([row.taskId])}
							>
								Закрыть
							</Button>
							<Button
								tone="ghost"
								disabled={busy}
								onClick={() => void props.state.keep([row.taskId])}
							>
								Оставить
							</Button>
						</div>
						<p className="[overflow-wrap:anywhere]">{row.why}</p>
						<details className="text-[12px] text-muted-foreground">
							<summary className="cursor-pointer">Подробности</summary>
							<p className="[overflow-wrap:anywhere]">{row.evidence}</p>
						</details>
					</li>
				))}
			</ul>
		</div>
	);
};
