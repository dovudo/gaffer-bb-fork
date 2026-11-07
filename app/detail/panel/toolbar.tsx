import { Button } from "../../shared/index.js";
import type { PanelSize } from "./types.js";

export const Toolbar = (props: {
	taskKey: string;
	size: PanelSize;
	onSize: (size: PanelSize) => void;
	onClose: () => void;
}) => {
	const { size } = props;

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
				title={size === "full" ? "Show the board again" : "Fill the page"}
				aria-pressed={size === "full"}
				onClick={() => props.onSize(size === "full" ? "normal" : "full")}
			>
				Full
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
