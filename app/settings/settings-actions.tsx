import { Button, ConfirmButton } from "../shared/index.js";

// Save (only for a valid row) and Reset to defaults, which saves at once and so asks first.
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
		<ConfirmButton
			confirm
			label="Reset to defaults"
			consequence="Every setting of this project goes back to its default and is saved at once. Your values are not kept."
			disabled={props.pending}
			onClick={props.reset}
		/>
	</div>
);
