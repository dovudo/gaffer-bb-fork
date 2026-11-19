// The briefer's card's button row: [Ответить] runs the picked option, [Позже] the stage's backlog action when it
// has one, and "⋯" opens the menu. A closing or destructive action takes a second press, as on today's card.
import type { DecisionBrief } from "../../../src/ui/index.js";
import { Button, ConfirmButton } from "../../shared/index.js";

export const BriefedActions = (props: {
	brief: DecisionBrief;
	confirm: boolean;
	// What the picked option leads to, said again in the confirm popover.
	consequence: string | undefined;
	canSend: boolean;
	busy: string | null;
	menu: boolean;
	onSend: () => void;
	onLater: () => void;
	onMenu: () => void;
}) => (
	<div className="flex flex-wrap items-center gap-2">
		<ConfirmButton
			confirm={props.confirm}
			label="Ответить"
			consequence={props.consequence}
			tone="primary"
			loading={props.busy === "submit"}
			disabled={props.busy !== null || !props.canSend}
			onClick={props.onSend}
		/>
		{props.brief.later && (
			<Button
				loading={props.busy === props.brief.later.id}
				disabled={props.busy !== null}
				title={props.brief.later.consequence}
				onClick={props.onLater}
			>
				Позже
			</Button>
		)}
		<Button
			tone="ghost"
			className="ml-auto"
			aria-label="Ещё действия"
			aria-expanded={props.menu}
			onClick={props.onMenu}
		>
			⋯
		</Button>
	</div>
);
