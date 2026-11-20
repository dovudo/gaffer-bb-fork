import type { ReactNode, RefObject } from "react";
import {
	type GafferNav,
	GafferNavContext,
	PageRootContext,
} from "../shared/index.js";

// The page root: the element the page keys are scoped to, and the nav the cards use. It is the size
// container the side panel asks for its sheet layout, and the box that sheet covers.
export const PageShell = (props: {
	root: RefObject<HTMLDivElement | null>;
	nav: GafferNav;
	children: ReactNode;
}) => (
	<GafferNavContext.Provider value={props.nav}>
		<PageRootContext.Provider value={props.root}>
			<div
				ref={props.root}
				className="@container relative flex h-full min-h-0 flex-col bg-background text-foreground"
			>
				{props.children}
			</div>
		</PageRootContext.Provider>
	</GafferNavContext.Provider>
);
