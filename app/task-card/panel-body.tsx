import { RelativeTime, useTaskCard } from "../shared/index.js";
import { CardRow } from "./card-row/index.js";

const HISTORY_ROWS = 5;

export const PanelBody = (props: { taskKey: string }) => {
	const { value } = useTaskCard(props.taskKey);
	const ledger = value?.ledger;
	const rows = value ? value.history.slice(-HISTORY_ROWS).reverse() : [];

	return (
		<div className="flex flex-col gap-3 text-sm">
			<CardRow taskKey={props.taskKey} onOpen={() => {}} />
			{value?.task.description && (
				<p className="whitespace-pre-wrap text-muted-foreground">
					{value.task.description}
				</p>
			)}
			{ledger && (
				<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
					<dt className="text-muted-foreground">Phase</dt>
					<dd>{ledger.phase}</dd>
					<dt className="text-muted-foreground">Attempt</dt>
					<dd>{ledger.attempt}</dd>
					<dt className="text-muted-foreground">Rejections</dt>
					<dd>{ledger.rejections}</dd>
					{ledger.branch && (
						<>
							<dt className="text-muted-foreground">Branch</dt>
							<dd className="truncate font-mono">{ledger.branch}</dd>
						</>
					)}
				</dl>
			)}
			{rows.length > 0 && (
				<ul className="flex flex-col gap-1 text-xs">
					{rows.map((row) => (
						<li key={`${row.at}-${row.event}`} className="flex gap-2">
							<span className="shrink-0 text-muted-foreground">
								<RelativeTime at={row.at} />
							</span>
							<span className="truncate">
								{row.detail ? `${row.event}: ${row.detail}` : row.event}
							</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
};
