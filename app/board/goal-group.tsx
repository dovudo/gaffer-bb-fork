import { foldGoalGroup, type GoalGroup, LaneId } from "../../src/ui/index.js";
import { GoalTaskRow } from "./goal-task-row.js";

// One lane's tasks inside a goal card: the lane's title and count, the tasks, and "N more" / "Show less"
// on a long list of tasks that have not started (foldGoalGroup).
export const GoalGroupBlock = (props: {
	group: GoalGroup;
	opened: boolean;
	onToggle: () => void;
	onOpen: (key: string) => void;
}) => {
	const { group } = props;
	const urgent = group.id === LaneId.NeedsYou;
	const { shown, hidden, foldable } = foldGoalGroup(group, props.opened);

	return (
		<section className="border-t border-border first:border-t-0">
			<h4
				className={`flex items-center justify-between px-2 py-1 text-[11.5px] font-medium ${urgent ? "bg-amber-400/10 text-amber-600" : "bg-muted/50 text-muted-foreground"}`}
			>
				<span>{group.title}</span>
				<span>{group.tasks.length}</span>
			</h4>
			<ul>
				{shown.map((task) => (
					<GoalTaskRow
						key={task.key}
						task={task}
						urgent={urgent}
						onOpen={props.onOpen}
					/>
				))}
			</ul>
			{foldable && (
				<button
					type="button"
					aria-expanded={props.opened}
					onClick={props.onToggle}
					className="w-full border-t border-border/60 px-2 py-1 pl-[22px] text-left text-[11.5px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
				>
					{hidden > 0 ? `${hidden} more` : "Show less"}
				</button>
			)}
		</section>
	);
};
