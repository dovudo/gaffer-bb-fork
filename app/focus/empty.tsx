// Nothing waits for the owner: one calm line and the way to the board.
export const FocusEmpty = (props: { onBoard: () => void }) => (
	<div className="rounded-lg border border-dashed border-border p-6 text-center text-sm">
		<p className="font-medium">Ничего не ждёт тебя</p>
		<button
			type="button"
			onClick={props.onBoard}
			className="mt-1 text-xs text-blue-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
		>
			Открыть доску
		</button>
	</div>
);
