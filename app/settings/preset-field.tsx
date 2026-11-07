import { CONTROL } from "../shared/index.js";

// The preset select; a stored name missing from the list stays offered. An empty list shows the CLI hint.
export const PresetField = (props: {
	value: string;
	presetNames: string[];
	onChange: (value: string) => void;
}) => {
	const known = props.value === "" || props.presetNames.includes(props.value);
	const names = known ? props.presetNames : [props.value, ...props.presetNames];

	return (
		<>
			<select
				aria-label="Agent preset"
				value={props.value}
				onChange={(event) => props.onChange(event.target.value)}
				className={`${CONTROL} w-64`}
			>
				<option value="">none</option>
				{names.map((name) => (
					<option key={name} value={name}>
						{name}
					</option>
				))}
			</select>
			{props.presetNames.length === 0 && (
				<span className="text-muted-foreground">
					No presets yet: create one with{" "}
					<code className="font-mono">bb gaffer-bb preset create</code>.
				</span>
			)}
		</>
	);
};
