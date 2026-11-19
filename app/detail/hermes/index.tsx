import { useQuery } from "../../shared/index.js";
import { HermesCard } from "./hermes-card.js";
import { hermesStore } from "./store.js";

export { hermesStore } from "./store.js";

// The Hermes card of a mirrored task (ADR 0071); nothing for any other task.
export const HermesSection = (props: { taskKey: string }) => {
	const { value } = useQuery(hermesStore, props.taskKey);

	return value ? (
		<HermesCard
			key={`${value.sessionId}:${value.stage}:${value.followUp.state}`}
			view={value}
			taskKey={props.taskKey}
		/>
	) : null;
};
