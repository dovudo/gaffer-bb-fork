export const TitleInput = (props: {
	text: string;
	error: string | null;
	onChange: (text: string) => void;
	onSave: () => void;
	onCancel: () => void;
}) => {
	return (
		<div className="space-y-1">
			<input
				// biome-ignore lint/a11y/noAutofocus: the field opens on a click or key press and should take the typing
				autoFocus
				value={props.text}
				aria-label="Task title"
				maxLength={300}
				onChange={(event) => props.onChange(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Enter") {
						props.onSave();
					}

					if (event.key === "Escape") {
						event.stopPropagation();
						props.onCancel();
					}
				}}
				className="w-full rounded-md border border-border bg-background px-2 py-1 text-xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			/>
			{props.error && <p className="text-xs text-destructive">{props.error}</p>}
		</div>
	);
};
