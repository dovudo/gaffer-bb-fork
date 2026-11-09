// The Steps section: the task's workflow steps, read-only.
import type { TaskSteps } from "../../../src/board/ui.js";
import { createQueryStore, type Rpc, useQuery } from "../../shared/index.js";
import { Section } from "../section/index.js";

/** One entry per task key, loaded when the section opens or its task changes, and refetched on `gaffer-changed`, since settings can change. */
const stepsStore = createQueryStore<Rpc, TaskSteps>({
	fetch: (rpc, key) => rpc.call("steps", { key }),
});

export const StepsSection = (props: { taskKey: string }) => {
	const { value: steps, error } = useQuery(stepsStore, props.taskKey);

	return (
		<Section title="Steps" collapsed>
			{error !== null ? (
				<p className="text-xs text-muted-foreground">
					Steps could not be read: {error}
				</p>
			) : steps === null ? (
				<p className="text-xs text-muted-foreground">Loading…</p>
			) : (
				<ul className="space-y-1 text-xs">
					{steps.map((step) => (
						// Unique: verify names are unique within a project's settings.
						<li key={step.phase}>
							<span className="font-medium">{step.phase}</span>{" "}
							<span className="text-muted-foreground">
								{step.model === null
									? step.provider
									: `${step.provider} / ${step.model}`}
							</span>
							{step.acceptsExtras && step.skills.length > 0 && (
								<p className="text-muted-foreground">
									Skills: {step.skills.join(", ")}
								</p>
							)}
						</li>
					))}
				</ul>
			)}
		</Section>
	);
};
