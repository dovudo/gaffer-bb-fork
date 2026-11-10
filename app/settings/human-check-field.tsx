import { HUMAN_CHECK_HELP, HUMAN_CHECK_LABEL } from "../../src/ui/index.js";
import { CONTROL } from "../shared/index.js";

// The human-check select (ADR 0056): who looks at a task the evaluator has passed.
export const HumanCheckField = (props: {
	value: string;
	onChange: (value: string) => void;
}) => (
	<>
		<select
			aria-label={HUMAN_CHECK_LABEL}
			value={props.value}
			onChange={(event) => props.onChange(event.target.value)}
			className={`${CONTROL} w-64`}
		>
			<option value="always">always</option>
			<option value="gated">gated</option>
		</select>
		<span className="text-muted-foreground">{HUMAN_CHECK_HELP}</span>
	</>
);
