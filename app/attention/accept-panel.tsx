import type { BoardLayout, BoardRow } from "../../src/board/ui.js";
import { ACCEPT_ALL, checkedByDefault } from "../../src/ui/index.js";
import type { BoardStore } from "../shared/index.js";
import { AcceptHead } from "./accept-head.js";
import { AcceptRowView } from "./accept-row.js";
import { picksOf } from "./bulk.js";
import type { Loaded } from "./load.js";
import { PANEL } from "./panel-class.js";
import { useAccept } from "./use-accept.js";

// «Принять все рекомендации» (ADR 0074): every waiting task whose card recommends an answer, one compact row each;
// the ticked ones get their option one after another, an applied row leaves the list and the run ends with a
// summary. Rows the owner should look at himself (AcceptLook) sit apart at the bottom, unticked, with the reason.
export const AcceptPanel = (props: {
	rows: readonly BoardRow[];
	board: BoardStore;
	layout: BoardLayout | null;
	onClose: () => void;
}) => {
	const accept = useAccept(props.rows, props.board, props.layout);
	const picks = picksOf(accept.shown, accept.choices);
	const ready = accept.shown.filter((item) => checkedByDefault(item.row));
	const look = accept.shown.filter((item) => !checkedByDefault(item.row));
	const rowOf = (item: Loaded) => {
		const choice = accept.choices[item.row.key];

		return (
			choice && (
				<AcceptRowView
					key={item.row.key}
					row={item.row}
					choice={choice}
					result={accept.results[item.row.key]}
					busy={accept.busy}
					onChoose={(next) => accept.choose(item.row.key, next)}
					onRetry={() =>
						void accept.run([{ loaded: item, index: choice.index }], 1)
					}
				/>
			)
		);
	};

	return (
		<section
			aria-label={ACCEPT_ALL}
			className={PANEL}
			onKeyDown={(event) => event.key === "Escape" && props.onClose()}
		>
			<AcceptHead
				accept={accept}
				count={picks.length}
				onApply={() => void accept.run(picks, accept.shown.length)}
				onTickAll={(checked) => {
					for (const item of checked ? ready : accept.shown) {
						accept.choose(item.row.key, { checked });
					}
				}}
				onClose={props.onClose}
			/>
			{ready.length > 0 && (
				<ul className="flex flex-col">{ready.map(rowOf)}</ul>
			)}
			{look.length > 0 && (
				<section
					aria-label="Нужно посмотреть самому"
					className="border-t border-border pt-2"
				>
					<h3 className="text-[11px] font-semibold text-muted-foreground">
						Нужно посмотреть самому
					</h3>
					<ul className="flex flex-col">{look.map(rowOf)}</ul>
				</section>
			)}
		</section>
	);
};
