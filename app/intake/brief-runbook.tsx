import type { Brief } from "../../src/intake/types.js";
import { AREA, Block, Field } from "./fields.js";

// How to run and verify this work (the contract's runbook), and the choice to keep it for the whole project
// (ADR 0055). The box is unchecked by default: nothing reaches the project's settings unless it is ticked.
export const BriefRunbook = (props: {
	brief: Brief;
	onChange: (brief: Brief) => void;
	accept: boolean;
	onAccept: (accept: boolean) => void;
}) => {
	const { brief } = props;
	const runbook = brief.contract.runbook ?? "";

	return (
		<Block title="How to run and verify">
			<Field
				label="Runbook for this task"
				hint="Commands, logs, what must not be touched. The evaluator reads it."
			>
				<textarea
					rows={4}
					value={runbook}
					onChange={(event) =>
						props.onChange({
							...brief,
							contract: {
								...brief.contract,
								runbook: event.target.value === "" ? null : event.target.value,
							},
						})
					}
					className={AREA}
				/>
			</Field>
			{runbook.trim() !== "" && (
				<label className="flex items-center gap-2 text-xs">
					<input
						type="checkbox"
						checked={props.accept}
						onChange={(event) => props.onAccept(event.target.checked)}
					/>
					Add this to the project runbook
				</label>
			)}
		</Block>
	);
};
