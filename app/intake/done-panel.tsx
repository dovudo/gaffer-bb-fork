import { BriefSize } from "../../src/intake/types.js";
import type { IntakeView } from "../../src/intake/view.js";
import { Button } from "../shared/index.js";

// The brief was approved: the task is in the backlog (nothing started) or the goal went to the planner.
export const DonePanel = (props: {
	view: IntakeView;
	onOpen: (key: string) => void;
	onAnother: () => void;
}) => {
	const key = props.view.taskKey;
	const goal = props.view.brief?.size === BriefSize.Goal;

	return (
		<div
			role="status"
			className="mx-auto flex w-full max-w-xl flex-col items-start gap-3 px-4 py-14"
		>
			<h2 className="text-base font-medium">
				{goal ? `Goal ${key} created` : `${key} is in the backlog`}
			</h2>
			<p className="text-xs text-muted-foreground">
				{goal
					? "The planner is reading the project and writing a plan. You review the plan before anything is built."
					: "Its definition of done is saved with it. Nothing has been started: press Start on the task when you are ready."}
			</p>
			<div className="flex gap-2">
				{key && (
					<Button tone="primary" onClick={() => props.onOpen(key)}>
						Open {key}
					</Button>
				)}
				<Button onClick={props.onAnother}>New task</Button>
			</div>
		</div>
	);
};
