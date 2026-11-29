import type { BoardRow } from "../../src/board/ui.js";
import { FOCUS_TAG, focusTagOf, waitedRu } from "../../src/ui/index.js";
import { useProjects } from "../shared/index.js";

// One task of the decision queue: key, title, project, how long it waits, what kind of decision.
export const QueueRow = (props: {
	row: BoardRow;
	selected: boolean;
	onSelect: (key: string) => void;
}) => {
	const { row } = props;
	const project = useProjects().tagOf(row.tracker)?.name;
	const since = row.waitingSince ?? null;

	return (
		<li>
			<button
				type="button"
				data-card
				aria-current={props.selected}
				onClick={() => props.onSelect(row.key)}
				className={`w-full space-y-0.5 rounded-md border px-2 py-1.5 text-left text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${props.selected ? "border-amber-400/70 bg-amber-400/10" : "border-transparent hover:bg-accent"}`}
			>
				<span className="flex items-center gap-1.5 text-muted-foreground">
					<span className="font-mono">{row.key}</span>
					<span className="rounded bg-muted px-1 text-[10px]">
						{FOCUS_TAG[focusTagOf(row)]}
					</span>
					<span className="ml-auto">
						{since === null ? "" : waitedRu(since, Date.now())}
					</span>
				</span>
				<span className="line-clamp-2 block text-foreground">{row.title}</span>
				{project && (
					<span className="block text-muted-foreground">{project}</span>
				)}
			</button>
		</li>
	);
};
