import type { GoalTask } from "../../src/ui/index.js";
import { ClampedText } from "../shared/index.js";

// One task of a goal inside the goal's card: its key and title on up to two lines, and the short mark
// (who it waits for, how much it holds back). A click opens the task, as a click on its own card does.
export const GoalTaskRow = (props: {
	task: GoalTask;
	urgent: boolean;
	onOpen: (key: string) => void;
}) => {
	const { task } = props;

	return (
		<li className="border-t border-border/60">
			<button
				type="button"
				onClick={() => props.onOpen(task.key)}
				className="flex w-full items-start gap-1.5 px-2 py-1 text-left text-[12px] hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
			>
				<span
					aria-hidden="true"
					className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${props.urgent ? "bg-amber-500" : "bg-muted-foreground/40"}`}
				/>
				<span className="mr-0.5 mt-px shrink-0 font-mono text-[11px] text-muted-foreground">
					{task.key}
				</span>
				<ClampedText
					text={task.title}
					clamp="line-clamp-2"
					className="min-w-0 flex-1"
					inControl
				/>
				{task.note && (
					<span
						className={`shrink-0 rounded px-1 text-[10.5px] ${props.urgent ? "bg-amber-400/20 text-amber-600" : "bg-muted text-muted-foreground"}`}
					>
						{task.note}
					</span>
				)}
			</button>
		</li>
	);
};
