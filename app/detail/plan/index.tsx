// The plan of a goal: what the planner proposed, with dependencies, for the person to check (ADR 0046).
// Approve and rewrite are the stage's own actions (Flow actions below); this section shows and edits the draft.
import { useState } from "react";
import type { PlanViewData as PlanView } from "../../../src/board/contract-plan.js";
import { createQueryStore, type Rpc, useQuery } from "../../shared/index.js";
import { Section } from "../section/index.js";
import { PlanTaskRow } from "./task-row.js";
import { usePlanEdit } from "./use-plan-edit.js";

const planStore = createQueryStore<Rpc, PlanView | null>({
	fetch: (rpc, key) => rpc.call("planGet", { key }),
});

const STATUS: Record<string, string> = {
	planning: "planner is working",
	review: "waits for your review",
	approved: "approved",
	finished: "finished",
	failed: "no plan produced",
};

export const PlanSection = (props: { taskKey: string }) => {
	const { value: plan, error } = useQuery(planStore, props.taskKey);
	const [edited, setEdited] = useState<{ key: string; plan: PlanView } | null>(
		null,
	);
	const edit = usePlanEdit(props.taskKey, (next) =>
		setEdited({ key: props.taskKey, plan: next as PlanView }),
	);
	const shown = edited?.key === props.taskKey ? edited.plan : plan;

	if (error !== null) {
		return (
			<Section title="Plan">
				<p className="text-xs text-destructive">{error}</p>
			</Section>
		);
	}

	if (shown === null) {
		return null;
	}

	return (
		<Section title="Plan">
			<div className="space-y-2 text-xs">
				<p className="text-muted-foreground">
					{STATUS[shown.status] ?? shown.status} · round {shown.round}
					{shown.model ? ` · ${shown.model}` : ""}
				</p>
				{shown.error && <p className="text-destructive">{shown.error}</p>}
				{shown.feedback && (
					<p>
						Sent back with a comment:{" "}
						<span className="text-muted-foreground">{shown.feedback}</span>
					</p>
				)}
				{shown.summary && <p>{shown.summary}</p>}
				<ul className="space-y-2">
					{shown.tasks.map((item) => (
						<PlanTaskRow
							key={`${item.ref}:${item.title}:${item.description}`}
							item={item}
							dependents={shown.tasks
								.filter((other) => other.dependsOn.includes(item.ref))
								.map((other) => other.ref)}
							editable={shown.editable}
							busy={edit.busy}
							onTitle={(title) => void edit.rename(item.ref, title)}
							onDescription={(text) => void edit.describe(item.ref, text)}
							onRemove={(rewire) => void edit.remove(item.ref, rewire)}
						/>
					))}
				</ul>
				{edit.error && <p className="text-destructive">{edit.error}</p>}
			</div>
		</Section>
	);
};
