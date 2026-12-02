import type { BoardRow } from "../../src/board/ui.js";
import { formatTokens, waitedRu } from "../../src/ui/index.js";
import { Button, ErrorLine } from "../shared/index.js";
import { CardInstruct } from "./card-instruct.js";
import { RunningThread } from "./running-thread.js";
import type { Board } from "./types.js";
import { useSteer } from "./use-steer.js";

// One agent at work: key, title, stage, what it does now, how long, its tokens, «Поправить курс», «Открыть тред».
export const RunningRow = (props: {
	row: BoardRow;
	stage: string;
	line: string;
	board: Board;
	onOpen: (key: string) => void;
}) => {
	const { row } = props;
	const { writing, setWriting, error, send } = useSteer(row, props.board);
	const since = row.waitingSince ?? null;
	const meta = [
		props.stage,
		since === null ? null : waitedRu(since, Date.now()),
		row.tokens ? `${formatTokens(row.tokens)} токенов` : null,
	].filter((part) => part !== null);
	return (
		<li className="space-y-1 py-1.5 text-xs">
			<div className="flex flex-wrap items-center gap-2">
				<button
					type="button"
					onClick={() => props.onOpen(row.key)}
					className="text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span className="font-mono text-muted-foreground">{row.key}</span>{" "}
					{row.title}
				</button>
				<span className="text-muted-foreground">{meta.join(" · ")}</span>
				<span className="ml-auto flex gap-2">
					<Button tone="ghost" onClick={() => setWriting(!writing)}>
						Поправить курс
					</Button>
					<RunningThread taskKey={row.key} />
				</span>
			</div>
			<p className="text-muted-foreground">{props.line}</p>
			{writing && (
				<CardInstruct ref={null} with={null} busy={false} send={send} />
			)}
			<ErrorLine message={error} />
		</li>
	);
};
