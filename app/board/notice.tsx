// Why a drag was refused or a drop did not move its card, laid over the board (BoardFooter).
export const Notice = (props: { text: string }) => (
	<div
		role="status"
		className="pointer-events-none mb-4 rounded-md border border-border bg-card px-3 py-2 text-xs shadow-lg"
	>
		{props.text}
	</div>
);
