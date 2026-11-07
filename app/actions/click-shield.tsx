import type { ReactNode } from "react";

/** Keeps a click inside the menu from reaching the card behind it. */
export const ClickShield = (props: { children: ReactNode }) => {
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: only stops a click from reaching the card behind
		<div className="space-y-2" onClick={(event) => event.stopPropagation()}>
			{props.children}
		</div>
	);
};
