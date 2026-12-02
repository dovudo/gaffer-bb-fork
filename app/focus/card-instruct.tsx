import { type Ref, useState } from "react";
import { Button, SEND_BOX, SEND_ROW, sendOnEnter } from "../shared/index.js";

// «Дать указание»: the owner's own words to the task's agent; with an option that takes text, they go with it.
export const CardInstruct = (props: {
	// The option the words go with; null: a plain instruction.
	with: string | null;
	busy: boolean;
	// Resolves true when the words went through; the box is then emptied.
	send: (text: string) => Promise<boolean>;
	ref: Ref<HTMLTextAreaElement>;
}) => {
	const [text, setText] = useState("");
	const submit = () => {
		const typed = text.trim();

		if (typed !== "" && !props.busy) {
			void props.send(typed).then((sent) => sent && setText(""));
		}
	};

	return (
		<form
			className={SEND_ROW}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<textarea
				ref={props.ref}
				aria-label="Указание агенту"
				rows={2}
				className={SEND_BOX}
				placeholder={
					props.with
						? `«${props.with}»: что сказать агенту. Enter отправляет`
						: "Что сказать агенту задачи. Enter отправляет, Shift+Enter — новая строка"
				}
				value={text}
				onChange={(event) => setText(event.target.value)}
				onKeyDown={sendOnEnter(submit)}
			/>
			<Button
				tone="primary"
				type="submit"
				loading={props.busy}
				disabled={text.trim() === ""}
			>
				Отправить
			</Button>
		</form>
	);
};
