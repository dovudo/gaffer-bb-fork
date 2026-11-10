import { useState } from "react";
import { Button, CONTROL } from "../shared/index.js";

// The person's free-text answer. Enter sends, Shift+Enter adds a line; a key press that confirms an IME
// composition is not an Enter.
export const AnswerBox = (props: {
	disabled: boolean;
	busy: boolean;
	onSend: (text: string) => Promise<unknown>;
}) => {
	const [text, setText] = useState("");
	const ready = text.trim() !== "" && !props.disabled && !props.busy;

	const send = () => {
		if (!ready) {
			return;
		}

		const body = text.trim();

		setText("");
		void props.onSend(body);
	};

	return (
		<div className="flex items-end gap-2 border-t border-border p-3">
			<textarea
				aria-label="Your answer"
				placeholder="Answer in your own words…"
				rows={2}
				value={text}
				disabled={props.disabled}
				onChange={(event) => setText(event.target.value)}
				onKeyDown={(event) => {
					if (
						event.key === "Enter" &&
						!event.shiftKey &&
						!event.nativeEvent.isComposing
					) {
						event.preventDefault();
						send();
					}
				}}
				className={`${CONTROL} h-auto min-h-[3rem] flex-1 resize-none py-1.5 disabled:opacity-50`}
			/>
			<Button
				tone="primary"
				disabled={!ready}
				loading={props.busy}
				onClick={send}
			>
				Send
			</Button>
		</div>
	);
};
