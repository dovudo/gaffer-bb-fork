import { Button } from "../shared/index.js";

// Save (only for a valid row) and Reset to defaults.
export const SettingsActions = (props: {
	pending: boolean;
	save: (() => void) | null;
	reset: () => void;
}) => (
	<div className="flex gap-2">
		{props.save && (
			<Button tone="primary" loading={props.pending} onClick={props.save}>
				Save
			</Button>
		)}
		<Button disabled={props.pending} onClick={props.reset}>
			Reset to defaults
		</Button>
	</div>
);
