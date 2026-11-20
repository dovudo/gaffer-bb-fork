import { ThreadChat, ThreadTitle, useBbNavigate } from "@get-bb/plugin-sdk/app";
import { CloseButton } from "../detail/index.js";
import { Button } from "../shared/index.js";

// A thread's chat beside the board; "Open in bb" leaves the tab for the full thread page.
export const ThreadPanel = (props: {
	threadId: string;
	backTo: string | null;
	onBack: () => void;
	onClose: () => void;
}) => {
	const navigate = useBbNavigate();

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="flex shrink-0 items-center gap-1 border-b border-border px-3 py-2 text-xs">
				{props.backTo !== null && (
					<Button tone="ghost" onClick={props.onBack}>
						← {props.backTo}
					</Button>
				)}
				<span className="min-w-0 flex-1 truncate font-medium">
					<ThreadTitle threadId={props.threadId} />
				</span>
				<Button
					tone="ghost"
					title="Open the thread page (leaves Gaffer)"
					onClick={() => navigate.toThread(props.threadId)}
				>
					Open in bb
				</Button>
				<CloseButton title="Close (Esc)" onClick={props.onClose} />
			</div>
			<ThreadChat
				key={props.threadId}
				threadId={props.threadId}
				variant="compact"
				className="min-h-0 flex-1"
			/>
		</div>
	);
};
