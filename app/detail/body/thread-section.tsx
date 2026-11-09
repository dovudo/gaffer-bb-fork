import type { TaskDetail } from "../../../src/board/ui.js";
import { RelativeTime, ThreadLink } from "../../shared/index.js";
import { Section } from "../section/index.js";

type Thread = NonNullable<TaskDetail["thread"]>;

export const ThreadSection = (props: { thread: Thread }) => {
	const { thread } = props;

	return (
		<Section title="Agent thread" collapsed>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
				<span className="min-w-0 truncate font-medium">
					{thread.title ?? "Task thread"}
				</span>
				{thread.startedAt !== null && (
					<span className="text-muted-foreground">
						started <RelativeTime at={thread.startedAt} />
					</span>
				)}
				<ThreadLink threadId={thread.id}>Open thread</ThreadLink>
			</div>
		</Section>
	);
};
