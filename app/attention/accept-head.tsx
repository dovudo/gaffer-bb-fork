import {
	ACCEPT_ALL,
	applyLabel,
	progressLine,
	summaryLine,
} from "../../src/ui/index.js";
import { Button } from "../shared/index.js";
import type { useAccept } from "./use-accept.js";

// The panel's head: the title and «×», then «Принять N рекомендаций» as its one primary button (N = ticked rows it
// can run) and «Снять все» while any row is ticked, else «Отметить все»; then the progress of a run or the summary
// of the last one.
export const AcceptHead = (props: {
	accept: ReturnType<typeof useAccept>;
	count: number;
	onApply: () => void;
	onTickAll: (checked: boolean) => void;
	onClose: () => void;
}) => {
	const { accept } = props;
	const anyTicked = accept.shown.some(
		(item) => accept.choices[item.row.key]?.checked,
	);

	return (
		<header className="space-y-2">
			<div className="flex items-center gap-1.5">
				<h2 className="mr-auto text-sm font-semibold">{ACCEPT_ALL}</h2>
				<Button tone="ghost" aria-label="Закрыть" onClick={props.onClose}>
					×
				</Button>
			</div>
			<div className="flex flex-wrap items-center gap-1.5">
				<Button
					tone="primary"
					loading={accept.busy}
					disabled={props.count === 0}
					onClick={props.onApply}
				>
					{applyLabel(props.count)}
				</Button>
				{accept.shown.length > 0 && (
					<Button
						tone="ghost"
						disabled={accept.busy}
						onClick={() => props.onTickAll(!anyTicked)}
					>
						{anyTicked ? "Снять все" : "Отметить все"}
					</Button>
				)}
			</div>
			<div role="status" className="space-y-1">
				{accept.progress && (
					<p className="text-muted-foreground">
						{progressLine(accept.progress.done, accept.progress.total)}
					</p>
				)}
				{accept.summary && (
					<p className="font-medium">{summaryLine(accept.summary)}</p>
				)}
				{accept.error && <p className="text-destructive">{accept.error}</p>}
				{accept.loaded === null && !accept.error && (
					<p className="text-muted-foreground">Читаю карточки…</p>
				)}
				{accept.loaded !== null && accept.shown.length === 0 && (
					<p className="text-muted-foreground">Рекомендаций сейчас нет.</p>
				)}
			</div>
		</header>
	);
};
