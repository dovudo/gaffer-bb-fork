import { useBbNavigate } from "@get-bb/plugin-sdk/app";
import { Button } from "../../shared/index.js";
import type { PanelSize } from "./types.js";

export const Toolbar = (props: {
	taskKey: string;
	/** The agent thread of the task, when it has one. */
	threadId: string | null;
	size: PanelSize;
	onSize: (size: PanelSize) => void;
	onClose: () => void;
}) => {
	const { size } = props;
	const navigate = useBbNavigate();

	return (
		<div className="flex items-center gap-1 px-4 py-2">
			<span className="mr-auto font-mono text-xs text-muted-foreground">
				{props.taskKey}
			</span>
			<Button
				tone="ghost"
				title={size === "wide" ? "Back to the dragged width" : "Open wider"}
				aria-pressed={size === "wide"}
				onClick={() => props.onSize(size === "wide" ? "normal" : "wide")}
			>
				Wide
			</Button>
			<Button
				tone="ghost"
				disabled={props.threadId === null}
				title={
					props.threadId === null
						? "No agent thread yet: it appears when the task starts"
						: "Open the agent thread page"
				}
				onClick={() => {
					if (props.threadId !== null) {
						navigate.toThread(props.threadId);
					}
				}}
			>
				Thread ↗
			</Button>
			<Button
				tone="ghost"
				aria-label="Close"
				title="Close (Esc)"
				onClick={props.onClose}
			>
				✕
			</Button>
		</div>
	);
};
