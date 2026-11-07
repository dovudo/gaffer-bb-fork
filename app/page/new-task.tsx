import { useState } from "react";
import type { Tracker } from "../../src/board/ui.js";
import { Button } from "../shared/index.js";
import { NewTaskForm } from "./new-task-form.js";
import type { NewTaskDraft } from "./types-header.js";

// "New task" opens NewTaskForm under the button.
export const NewTask = (props: {
	tracker: Tracker;
	trackers: readonly Tracker[];
	onCreate: (draft: NewTaskDraft) => Promise<void>;
}) => {
	const [open, setOpen] = useState(false);

	return (
		<div className="relative">
			<Button aria-expanded={open} onClick={() => setOpen(!open)}>
				New task
			</Button>
			{open && <NewTaskForm {...props} close={() => setOpen(false)} />}
		</div>
	);
};
