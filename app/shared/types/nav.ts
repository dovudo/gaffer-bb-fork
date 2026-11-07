// How links inside the Gaffer page open threads and tasks without leaving the tab.
export interface GafferNav {
	openThread: (threadId: string) => void;
	openTask: (key: string) => void;
}

// Selection shared by the list, board and activity views: a click opens, j/k only move the highlight.
export interface SelectionProps {
	selected: string | null;
	onSelect: (key: string) => void;
	onOpen: (key: string) => void;
}
