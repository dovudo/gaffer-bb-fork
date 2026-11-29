import type { Ref } from "react";
import type { FocusAsk } from "../../src/ui/index.js";
import { Button, ConfirmButton, ThreadLink } from "../shared/index.js";

// The card's action row (Enter in the queue moves the focus here): accept the recommendation, give an
// instruction, open the agent's thread or the task panel.
export const CardActions = (props: {
	ask: FocusAsk | null;
	busy: string | null;
	pick: (index: number) => void;
	instruct: () => void;
	threadId: string | null;
	open: () => void;
	ref: Ref<HTMLFieldSetElement>;
}) => {
	const index = props.ask?.recommended ?? null;
	const choice = index === null ? undefined : props.ask?.choices[index];

	return (
		<fieldset
			ref={props.ref}
			aria-label="Действия"
			className="m-0 flex min-w-0 flex-wrap items-center gap-2 border-0 p-0"
		>
			{index !== null && choice && (
				<ConfirmButton
					confirm={choice.confirm}
					label="Принять рекомендацию"
					consequence={choice.outcome}
					tone="primary"
					title={choice.label}
					loading={props.busy === `choice-${index}`}
					disabled={props.busy !== null}
					onClick={() => props.pick(index)}
				/>
			)}
			<Button disabled={props.busy !== null} onClick={props.instruct}>
				Дать указание
			</Button>
			{props.threadId && (
				<ThreadLink threadId={props.threadId}>Открыть тред</ThreadLink>
			)}
			<Button tone="ghost" onClick={props.open}>
				Открыть задачу
			</Button>
		</fieldset>
	);
};
