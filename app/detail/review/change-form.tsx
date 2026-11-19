import { Button, sendOnEnter } from "../../shared/index.js";

export const ChangeForm = (props: {
	busy: boolean;
	sending: boolean;
	comment: string;
	onComment: (comment: string) => void;
	onSend: (comment: string) => void;
	onCancel: () => void;
}) => {
	const { busy, comment } = props;
	// Enter sends, Shift+Enter adds a line; nothing is sent twice while a send runs.
	const send = () => {
		const text = comment.trim();

		if (text && !busy) {
			props.onSend(text);
		}
	};

	return (
		<form
			className="space-y-2"
			onSubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			<textarea
				required
				// biome-ignore lint/a11y/noAutofocus: the field opens on a click or key press and should take the typing
				autoFocus
				value={comment}
				onChange={(event) => props.onComment(event.target.value)}
				onKeyDown={(event) => {
					// Escape closes the form here, not the detail panel behind it.
					if (event.key === "Escape" && !busy) {
						event.stopPropagation();
						props.onCancel();

						return;
					}

					sendOnEnter(send)(event);
				}}
				aria-label="What should change"
				placeholder="What should change? Enter sends, Shift+Enter adds a line"
				className="h-24 w-full rounded-md border border-border bg-transparent p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<div className="flex gap-2">
				<Button
					type="submit"
					tone="primary"
					loading={props.sending}
					disabled={busy || comment.trim() === ""}
				>
					Send to agent
				</Button>
				<Button tone="ghost" disabled={busy} onClick={props.onCancel}>
					Cancel
				</Button>
			</div>
		</form>
	);
};
