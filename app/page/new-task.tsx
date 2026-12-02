import { Button } from "../shared/index.js";

// "New task" opens the interview window over the work area (app/intake); pressing it again closes it.
export const NewTask = (props: { open: boolean; onToggle: () => void }) => (
	<Button
		tone="primary"
		className="whitespace-nowrap"
		aria-pressed={props.open}
		onClick={props.onToggle}
	>
		New task
	</Button>
);
