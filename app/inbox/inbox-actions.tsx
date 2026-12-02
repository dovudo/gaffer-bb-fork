import { Button, CONTROL_BOX } from "../shared/index.js";
import { LinearLink } from "./linear-link.js";

// A suggestion's decisions and its way out to Linear. «В бэклог» is off while it has nowhere to go.
export const InboxActions = (props: {
	url: string;
	target: string | null;
	busy: boolean;
	onAccept: () => void;
	onDismiss: () => void;
}) => (
	<span className="flex shrink-0 items-center gap-1">
		<Button
			tone="success"
			disabled={props.busy || props.target === null}
			title={props.target === null ? "Выберите проект вверху" : undefined}
			onClick={props.onAccept}
		>
			В бэклог
		</Button>
		<Button tone="ghost" disabled={props.busy} onClick={props.onDismiss}>
			Не нужно
		</Button>
		{props.url && (
			<LinearLink
				url={props.url}
				className={`${CONTROL_BOX} border-transparent text-muted-foreground hover:bg-accent hover:text-foreground`}
			>
				Открыть в Linear
			</LinearLink>
		)}
	</span>
);
