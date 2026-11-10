// The project runbook (ADR 0055): free multi-line text, empty means none.
export const RunbookField = (props: {
	value: string;
	onChange: (value: string) => void;
}) => (
	<>
		<textarea
			aria-label="Runbook"
			value={props.value}
			onChange={(event) => props.onChange(event.target.value)}
			className="h-40 rounded border border-border bg-transparent p-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		/>
		<span className="text-muted-foreground">
			How to run and verify this project: commands, logs, what must not be
			touched. Builders, evaluators and the interviewer read it.
		</span>
	</>
);
