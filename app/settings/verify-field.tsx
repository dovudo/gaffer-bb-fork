// The verify commands as `name=run` lines; read-only when a command cannot round-trip (ADR 0028).
export const VerifyField = (props: {
	value: string;
	locked: boolean;
	onChange: (value: string) => void;
}) => (
	<>
		<textarea
			aria-label="Verify commands"
			value={props.value}
			readOnly={props.locked}
			onChange={(event) => props.onChange(event.target.value)}
			className="h-24 rounded border border-border bg-transparent p-2 font-mono text-xs read-only:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		/>
		{props.locked && (
			<span className="text-muted-foreground">
				A command here cannot be edited as a line; change it with{" "}
				<code className="font-mono">bb gaffer-bb settings set</code>.
			</span>
		)}
	</>
);
