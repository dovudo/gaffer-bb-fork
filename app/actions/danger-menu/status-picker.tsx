import { Stage } from "../../../src/board/ui.js";

const STAGES = Object.values(Stage);

export const StatusPicker = (props: {
	status: Stage;
	busy: boolean;
	onChange: (status: Stage) => void;
}) => {
	return (
		<select
			aria-label="New status"
			value={props.status}
			disabled={props.busy}
			onChange={(event) => {
				const next = STAGES.find((item) => item === event.target.value);

				if (next) {
					props.onChange(next);
				}
			}}
			className="w-full rounded border border-border bg-transparent px-1 py-0.5 text-xs"
		>
			{STAGES.map((item) => (
				<option
					key={item}
					value={item}
					className="bg-popover text-popover-foreground"
				>
					{item}
				</option>
			))}
		</select>
	);
};
