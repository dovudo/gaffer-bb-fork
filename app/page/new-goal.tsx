import { useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { Button } from "../shared/index.js";
import { NewGoalForm } from "./new-goal-form.js";
import type { GoalDraft } from "./types-header.js";

// "Новая цель" opens NewGoalForm under the button.
export const NewGoal = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	onGoal: (draft: GoalDraft) => Promise<void>;
}) => {
	const [open, setOpen] = useState(false);

	return (
		<div className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				Новая цель
			</Button>
			{open && <NewGoalForm {...props} close={() => setOpen(false)} />}
		</div>
	);
};
