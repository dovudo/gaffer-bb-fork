import { Button } from "../../shared/index.js";
import type { StopChoice, StopTarget } from "./types.js";

// One button per shown stop choice; the pressed one is being confirmed.
export const ChoiceButtons = (props: {
	choices: readonly StopChoice[];
	confirming: StopTarget | null;
	disabled: boolean;
	title: string | undefined;
	onPick: (to: StopTarget | null) => void;
}) => (
	<div className="flex flex-wrap gap-2">
		{props.choices.map((item) => (
			<Button
				key={item.to}
				tone={item.tone}
				aria-pressed={props.confirming === item.to}
				disabled={props.disabled}
				title={props.title}
				onClick={() =>
					props.onPick(props.confirming === item.to ? null : item.to)
				}
			>
				{item.label}
			</Button>
		))}
	</div>
);
