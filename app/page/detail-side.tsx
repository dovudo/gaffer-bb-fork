import { TaskDetailPanel } from "../detail/index.js";
import { ErrorBoundary } from "../shared/index.js";
import { SidePanel } from "./side-panel.js";
import { ThreadPanel } from "./thread-panel.js";
import type { DetailSideProps } from "./types.js";

// The side panel: a thread over the routed task's detail.
export const DetailSide = (props: DetailSideProps) => {
	const { taskKey, thread } = props;

	return (
		<SidePanel
			size={props.size}
			width={props.width}
			onWidth={(width) => {
				props.onWidth(width);

				if (props.size === "wide") {
					props.onSize("normal");
				}
			}}
		>
			{thread !== null && (
				<ThreadPanel
					threadId={thread}
					backTo={taskKey}
					onBack={props.closeThread}
					onClose={() =>
						taskKey === null ? props.closeThread() : props.openTask(null)
					}
				/>
			)}
			{/* Hidden, not unmounted, while a thread shows, so the detail keeps its state. */}
			{taskKey !== null && (
				<div className={thread !== null ? "hidden" : "h-full min-h-0"}>
					<ErrorBoundary label="task detail" resetKey={taskKey}>
						<TaskDetailPanel
							taskKey={taskKey}
							act={props.store.act}
							markHuman={props.store.markHuman}
							approval={props.approval}
							layout={props.layout}
							move={props.store.move}
							approve={props.store.approve}
							size={props.size}
							onSize={props.onSize}
							onClose={() => props.openTask(null)}
						/>
					</ErrorBoundary>
				</div>
			)}
		</SidePanel>
	);
};
