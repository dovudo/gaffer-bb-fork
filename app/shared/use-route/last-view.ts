import { useEffect, useRef } from "react";
import { isView, type View } from "../../../src/ui/index.js";
import { readPersisted, writePersisted } from "../persist.js";

const VIEW_KEY = "view";

// The view saved by the last visit on this browser, else the list.
const savedView = (): View => readPersisted<View>(VIEW_KEY, "list", isView);

// The view of the route, else the last one picked, so a bare `task/<KEY>` link keeps it;
// saved, so the next visit opens it too.
export const useLastView = (routedView: View | null) => {
	const previousView = useRef<View>(savedView());
	const view = routedView ?? previousView.current;

	useEffect(() => {
		previousView.current = view;
		writePersisted(VIEW_KEY, view);
	}, [view]);

	return view;
};
