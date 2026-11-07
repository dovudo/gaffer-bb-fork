import { createContext, type RefObject } from "react";
import { inPageScope } from "../../../src/ui/index.js";

// The Gaffer page's root element; the views' selection keys take only keys meant for it.
export const PageRootContext = createContext<RefObject<HTMLElement | null>>({
	current: null,
});

// The listeners stay on window, but take only keys meant for the page: aimed inside the
// page root, or at the body (where keys go once focus falls there).
export const inPage = (event: KeyboardEvent, root: HTMLElement | null) => {
	const target = event.target instanceof Node ? event.target : null;

	return inPageScope<Node>(target, {
		root,
		body: document.body,
		documentElement: document.documentElement,
	});
};
