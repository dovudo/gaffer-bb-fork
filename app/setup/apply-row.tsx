import { Button } from "../shared/index.js";
import type { ApplyState } from "./types.js";

// Back, Apply (disabled when the flow is already applied) and, after a refusal, Preview again: clear,
// then again (ADR 0026).
export const ApplyRow = (props: {
	apply: ApplyState;
	same: boolean;
	back: () => void;
	again: () => void;
	spec: unknown;
	baseVersion: number | null;
}) => (
	<div className="flex gap-2">
		<Button onClick={props.back}>Back</Button>
		<Button
			tone="primary"
			loading={props.apply.pending}
			disabled={props.same}
			title={props.same ? "This flow is already applied" : undefined}
			onClick={() => props.apply.apply(props.spec, props.baseVersion)}
		>
			Apply
		</Button>
		{props.apply.issues.length > 0 && (
			<Button
				onClick={() => {
					props.apply.clear();
					props.again();
				}}
			>
				Preview again
			</Button>
		)}
	</div>
);
