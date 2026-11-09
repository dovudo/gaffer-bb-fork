import type { RefObject } from "react";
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
	onCreate: (draft: NewTaskDraft) => Promise<void>;
	onGoal: (draft: GoalDraft) => Promise<void>;
	// Cards that wait on a person, over every row of the board.
	needsYou: number;
	trackers: readonly Tracker[] | null;
}

// What the New task form sends: the project (the page's own, or the picked one on "all projects"),
// the title and description, and whether to start it (todo) or leave it in the backlog.
export interface NewTaskDraft {
	tracker: string;
	title: string;
	description: string;
	start: boolean;
}

// What the New goal form sends: the project, the goal and optional architecture notes.
export interface GoalDraft {
	tracker: string;
	goal: string;
	notes: string;
}

// Setup and Settings buttons for a non-null tracker: screen.open(next), or screen.close() on the open one.
export interface ScreenButtonsProps {
	tracker: Tracker | null;
	screen: ScreenState;
}

export interface HeaderProps extends BoardControlsProps {
	error: string | null;
	onProject: (trackerId: string) => void;
	screen: ScreenState;
}

// What BoardPage hands PageHeader, which assembles HeaderProps from it.
export interface PageHeaderProps {
	page: BoardPageProps;
	data: PageData;
	search: RefObject<HTMLInputElement | null>;
	taskKey: string | null;
	openTask: (key: string | null) => void;
	screen: ScreenState;
}
