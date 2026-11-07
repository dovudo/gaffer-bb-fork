// The pill under a truncated Done or Canceled column; `onClick` expands the whole column.
export const ShowMorePill = (props: {
	hidden: number;
	onClick: () => void;
}) => (
	<button
		type="button"
		onClick={props.onClick}
		className="mx-auto my-2 block rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
	>
		Show more ({props.hidden})
	</button>
);
