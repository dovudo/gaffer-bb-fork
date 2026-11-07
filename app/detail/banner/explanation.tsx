import type { BannerFacts } from "./types.js";

export const Explanation = (props: BannerFacts) => {
	return (
		<p className="text-muted-foreground">
			{props.conflictStop
				? "Resolve conflicts keeps the branch, merges main into it and resolves the conflicts. Rebuild with context starts the task again from a fresh copy of main and gives the agent the old branch and its history to learn from."
				: "Fix what is described above, then Try from scratch to send the task back to Todo and redo the whole work."}
			{!props.conflictStop &&
				props.adoptable &&
				" Adopt branch keeps the finished branch and sends it to the merge queue."}
		</p>
	);
};
