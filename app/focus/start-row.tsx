import type { BoardRow } from "../../src/board/ui.js";
import {
	type AcceptResult,
	AcceptState,
	startLine,
} from "../../src/ui/index.js";
import { PriorityIcon, useProjects } from "../shared/index.js";

// One start question: a tick, key, title (opens the task), project, priority and the one-line recommendation.
export const StartRow = (props: {
	row: BoardRow;
	checked: boolean;
	result: AcceptResult | undefined;
	onToggle: (key: string) => void;
	onOpen: (key: string) => void;
}) => {
	const { row, result } = props;
	const project = useProjects().tagOf(row.tracker)?.name;

	return (
		<li className="flex items-start gap-2 py-1 text-xs">
			<input
				type="checkbox"
				aria-label={`Выбрать ${row.key}`}
				checked={props.checked}
				onChange={() => props.onToggle(row.key)}
				className="mt-0.5"
			/>
			<PriorityIcon priority={row.priority} />
			<div className="min-w-0 flex-1">
				<button
					type="button"
					onClick={() => props.onOpen(row.key)}
					className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span className="font-mono text-muted-foreground">{row.key}</span>{" "}
					{row.title}
				</button>
				<p className="text-muted-foreground">
					{project && `${project} · `}
					{startLine(row.proposal?.summary ?? "")}
				</p>
				{result?.state === AcceptState.Refused && (
					<p className="text-destructive">{result.reason}</p>
				)}
				{result?.state === AcceptState.Running && <p>Запускаю…</p>}
			</div>
		</li>
	);
};
