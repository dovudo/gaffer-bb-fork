// The side panel's close button: an X drawn in the theme's foreground with a border, 40×40 on a
// narrow page (a finger target in the sheet), 32×32 beside the board.
export const CloseButton = (props: { title: string; onClick: () => void }) => (
	<button
		type="button"
		aria-label="Close"
		title={props.title}
		onClick={props.onClick}
		className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-accent @min-[640px]:size-8"
	>
		<svg
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.8}
			strokeLinecap="round"
			className="size-4"
			aria-hidden="true"
		>
			<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
		</svg>
	</button>
);
