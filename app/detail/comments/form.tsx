import { useState } from "react";
import { Button, SEND_BOX, SEND_ROW, sendOnEnter } from "../../shared/index.js";
import { useTaskActions } from "../task-actions/index.js";

/** A plain comment as the person; it does not change the task's status. */
export const CommentForm = () => {
	const actions = useTaskActions();
	const [text, setText] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const submit = async () => {
		setBusy(true);
		setError(null);

		try {
			const message = await actions.comment(text);

			setError(message);

			// The text stays when the comment fails, so nothing typed is lost.
			if (message === null) {
				setText("");
			}
		} finally {
			setBusy(false);
		}
	};

	const send = () => {
		if (text.trim() !== "" && !busy) {
			void submit();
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
			<div className={SEND_ROW}>
				<textarea
					value={text}
					rows={2}
					onChange={(event) => setText(event.target.value)}
					onKeyDown={sendOnEnter(send)}
					aria-label="Comment"
					placeholder="Leave a comment… Enter sends, Shift+Enter adds a line"
					className={SEND_BOX}
				/>
				<Button
					type="submit"
					loading={busy}
					disabled={busy || text.trim() === ""}
				>
					Send
				</Button>
			</div>
			{error && <p className="text-xs text-destructive">{error}</p>}
		</form>
	);
};
