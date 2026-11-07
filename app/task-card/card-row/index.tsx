import { PriorityIcon, StatusChip, useTaskCard } from "../../shared/index.js";
import { hintOf } from "./hint.js";
import { useOpen } from "./use-open.js";

export { ACTION_ID } from "./use-open.js";

export const CardRow = (props: {
	taskKey: string;
	fallbackTitle?: string;
	onOpen?: () => void;
}) => {
	const { value, notFound } = useTaskCard(props.taskKey);
	const { open, openTab } = useOpen(props.taskKey, props.onOpen);
	const hint = value ? hintOf(value) : "";

	return (
		<div className="flex items-center gap-2 rounded-md border border-border bg-muted/30 px-2 py-1.5 text-sm">
			<button
				type="button"
				onClick={open}
				disabled={notFound}
				className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				{value && <PriorityIcon priority={value.task.priority} />}
				<span className="shrink-0 font-mono text-xs text-muted-foreground">
					{props.taskKey}
				</span>
				{notFound ? (
					<span className="truncate text-muted-foreground">
						{props.taskKey} not found
					</span>
				) : (
					<span className="truncate">
						{value?.task.title ?? props.fallbackTitle ?? ""}
					</span>
				)}
				{value && (
					<StatusChip icon={value.stageIcon} title={value.stageTitle} />
				)}
				{hint && (
					<span className="shrink-0 text-xs text-muted-foreground">{hint}</span>
				)}
			</button>
			<button
				type="button"
				title="Open in Gaffer"
				aria-label="Open in Gaffer"
				disabled={notFound}
				onClick={openTab}
				className="shrink-0 px-1 text-muted-foreground hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				↗
			</button>
		</div>
	);
};
