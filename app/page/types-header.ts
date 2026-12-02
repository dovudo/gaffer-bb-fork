import type { ReactNode, RefObject } from "react";
import type { Tracker } from "../../src/board/ui.js";
import type { Filters, View } from "../../src/ui/index.js";
import type { BoardPageProps, ScreenState } from "./types.js";
import type { usePageData } from "./use-page-data.js";

export type PageData = ReturnType<typeof usePageData>;

// The view switch, filters and New task, shown only when boardControlsShown (ADR 0026).
export interface BoardControlsProps {
	tracker: Tracker | null;
	view: View;
	filters: Filters;
	setFilters: (filters: Filters) => void;
	labels: readonly string[];
	search: RefObject<HTMLInputElement | null>;
	onView: (view: View) => void;
	// The New task button: opens or closes the interview window.
	onNewTask: () => void;
	newTaskOpen: boolean;
	// Cards that wait on a person, over every row of the board.
	needsYou: number;
	// What the Focus view shows: decisions and start questions not put off (the «Ждут меня» number, ADR 0094).
	focus: number;
	// Finished results that wait for the owner's verdict (the Review lane, ADR 0082).
	review?: number;
	// Questions that wait for the owner over every row of the board (ADR 0057).
	questions?: number;
	trackers: readonly Tracker[] | null;
}

// What Skip interview sends: the project (the page's own, or the picked one on "all projects"),
// the title and description, and whether to start it (todo) or leave it in the backlog.
export interface NewTaskDraft {
	tracker: string;
	title: string;
	description: string;
	start: boolean;
	// The task's own preset (ADR 0092); absent runs on the project's.
	preset?: string;
}

export interface HeaderProps extends BoardControlsProps {
	error: string | null;
	// The error dot's press: fetch the board and the projects again.
	retry: () => void;
	// More at the right end of the toolbar, before the error dot (the manager's button).
	extra?: ReactNode;
	onProject: (trackerId: string) => void;
	screen: ScreenState;
}

// What BoardPage hands PageHeader, which assembles HeaderProps from it.
export interface PageHeaderProps {
	page: BoardPageProps;
	data: PageData;
	search: RefObject<HTMLInputElement | null>;
	taskKey: string | null;
	screen: ScreenState;
	newTask: { open: boolean; toggle: () => void };
	// The manager's button at the right end of the toolbar.
	extra?: ReactNode;
}
