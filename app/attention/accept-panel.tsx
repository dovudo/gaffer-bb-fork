import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { ACCEPT_ALL, AcceptState, applyLabel } from "../../src/ui/index.js";
import { type BoardStore, Button } from "../shared/index.js";
import { AcceptRowView } from "./accept-row.js";
import { PANEL } from "./panel-class.js";
import { useAccept } from "./use-accept.js";

// «Принять все рекомендации» (ADR 0074): every waiting task whose card recommends an answer, one row each; the
// checked ones get their recommendation, one after another, and each row says how it went.
export const AcceptPanel = (props: {
	rows: readonly BoardRow[];
	board: BoardStore;
	layout: BoardLayout | null;
	onClose: () => void;
}) => {
	const accept = useAccept(props.rows, props.board, props.layout);
	const pending = (accept.loaded ?? []).filter(
		(item) =>
			accept.checked.has(item.row.key) &&
			accept.results[item.row.key]?.state !== AcceptState.Done,
	);

	return (
		<section
			aria-label={ACCEPT_ALL}
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && props.onClose()}
		>
			<h2 className="text-sm font-semibold">{ACCEPT_ALL}</h2>
			{accept.error && <p className="text-destructive">{accept.error}</p>}
			{accept.loaded === null && !accept.error && (
				<p className="text-muted-foreground">Читаю карточки…</p>
			)}
			{accept.loaded?.length === 0 && (
				<p className="text-muted-foreground">Рекомендаций сейчас нет.</p>
			)}
			<ul className="flex flex-col">
				{(accept.loaded ?? []).map((item) => (
					<AcceptRowView
						key={item.row.key}
						row={item.row}
						checked={accept.checked.has(item.row.key)}
						result={accept.results[item.row.key]}
						busy={accept.busy}
						onToggle={() => accept.toggle(item.row.key)}
						onAnswer={(index) => void accept.run([{ loaded: item, index }])}
					/>
				))}
			</ul>
			<div className="flex justify-end gap-2">
				<Button tone="ghost" onClick={props.onClose}>
					{Object.keys(accept.results).length > 0 ? "Закрыть" : "Отмена"}
				</Button>
				<Button
					tone="primary"
					loading={accept.busy}
					disabled={pending.length === 0}
					onClick={() =>
						void accept.run(
							pending.map((item) => ({
								loaded: item,
								index: item.row.recommended,
							})),
						)
					}
				>
					{applyLabel(pending.length)}
				</Button>
			</div>
		</section>
	);
};
