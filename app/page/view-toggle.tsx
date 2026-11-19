import { VIEW_KEYS, VIEWS, type View } from "../../src/ui/index.js";

const ORDER: readonly View[] = ["list", "board", "activity"];

// The list/board/activity switch; each button names its shortcut letter.
export const ViewToggle = (props: {
	view: View;
	disabled: boolean;
	onPick: (view: View) => void;
}) => (
	<fieldset
		aria-label="View"
		className="flex min-w-0 rounded border border-border p-0.5"
	>
		{ORDER.map((item) => {
			const key = Object.keys(VIEW_KEYS).find(
				(letter) => VIEW_KEYS[letter] === item,
			);

			return (
				<button
					key={item}
					type="button"
					aria-pressed={props.view === item}
					title={key ? `${VIEWS[item]} (${key})` : VIEWS[item]}
					disabled={props.disabled}
					onClick={() => props.onPick(item)}
					className={`h-6 rounded px-2 text-xs capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${props.view === item ? "bg-accent" : "text-muted-foreground hover:text-foreground"}`}
				>
					{item}
				</button>
			);
		})}
	</fieldset>
);
