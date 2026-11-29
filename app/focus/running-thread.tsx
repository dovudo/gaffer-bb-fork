import { detailStore } from "../detail/index.js";
import { ThreadLink, useQuery } from "../shared/index.js";

// «Открыть тред» of an agent at work: its current thread, as the task panel names it.
export const RunningThread = (props: { taskKey: string }) => {
	const thread = useQuery(detailStore, props.taskKey).value?.thread;

	return thread ? (
		<ThreadLink threadId={thread.id}>Открыть тред</ThreadLink>
	) : null;
};
