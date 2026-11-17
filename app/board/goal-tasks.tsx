import { useState } from "react";
import { goalTasks, type LaneId } from "../../src/ui/index.js";
import { useBoardLayout } from "../shared/index.js";
import { GoalGroupBlock } from "./goal-group.js";
import { useGoalRows } from "./goal-rows.js";

const Folded = (props: { label: string; count: number; tone: string }) => (
	<p
		className={`flex items-center justify-between border-t border-border px-2 py-1 text-[11.5px] font-medium first:border-t-0 ${props.tone}`}
	>
		<span>{props.label}</span>
		<span>{props.count}</span>
	</p>
);

// The tasks of a goal inside its card, grouped by the board's lanes with the most urgent first
// (goalTasks). Done and canceled tasks fold into one line each. Nothing is drawn for a goal with no task.
export const GoalTasks = (props: {
	goalKey: string;
	onOpen: (key: string) => void;
}) => {
	const [opened, setOpened] = useState<ReadonlySet<LaneId>>(new Set());
	const tasks = goalTasks(useBoardLayout(), props.goalKey, useGoalRows());
	const toggle = (lane: LaneId) =>
		setOpened((current) => {
			const next = new Set(current);

			if (!next.delete(lane)) {
				next.add(lane);
			}

			return next;
		});

	if (tasks.groups.length + tasks.done + tasks.canceled === 0) {
		return null;
	}

	return (
		<div className="relative overflow-hidden rounded-md border border-border">
			{tasks.groups.map((group) => (
				<GoalGroupBlock
					key={group.id}
					group={group}
					opened={opened.has(group.id)}
					onToggle={() => toggle(group.id)}
					onOpen={props.onOpen}
				/>
			))}
			{tasks.done > 0 && (
				<Folded label="✓ Done" count={tasks.done} tone="text-emerald-500" />
			)}
			{tasks.canceled > 0 && (
				<Folded
					label="Canceled"
					count={tasks.canceled}
					tone="text-muted-foreground"
				/>
			)}
		</div>
	);
};
