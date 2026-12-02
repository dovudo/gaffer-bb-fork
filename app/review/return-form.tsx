import { useState } from "react";
import { Button, sendOnEnter } from "../shared/index.js";

// «Вернуть» on a Review card: what should change, sent with the stage's send-back action (ADR 0082).
export const ReturnForm = (props: {
	busy: boolean;
	onSend: (comment: string) => void;
	onCancel: () => void;
}) => {
	const [comment, setComment] = useState("");
	const send = () => {
		const text = comment.trim();

		if (text && !props.busy) {
			props.onSend(text);
		}
	};

	return (
		<form
			className="flex flex-col gap-1.5"
			onSubmit={(event) => {
				event.preventDefault();
				send();
			}}
		>
			<textarea
				required
				// biome-ignore lint/a11y/noAutofocus: the field opens on «Вернуть» and should take the typing
				autoFocus
				value={comment}
				onChange={(event) => setComment(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Escape" && !props.busy) {
						event.stopPropagation();
						props.onCancel();

						return;
					}

					sendOnEnter(send)(event);
				}}
				aria-label="Что исправить"
				placeholder="Что исправить? Enter отправляет"
				className="h-16 w-full rounded-md border border-border bg-transparent p-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			<div className="flex gap-1.5">
				<Button
					type="submit"
					tone="warning"
					loading={props.busy}
					disabled={props.busy || comment.trim() === ""}
				>
					Вернуть
				</Button>
				<Button tone="ghost" disabled={props.busy} onClick={props.onCancel}>
					Отмена
				</Button>
			</div>
		</form>
	);
};
