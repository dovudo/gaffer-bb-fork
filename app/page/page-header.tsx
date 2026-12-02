import { type ReactNode, useMemo } from "react";
import {
	focusQueue,
	laneOfStage,
	needsYouTotal,
	pageLayout,
	questionCount,
	queueCount,
	reviewTotal,
} from "../../src/ui/index.js";
import { readSnoozed } from "../focus/index.js";
import { Header } from "./header.js";
import type { PageHeaderProps } from "./types-header.js";

// Header with props assembled from the page, its data, the panel route and the screen.
export const PageHeader = (props: PageHeaderProps): ReactNode => {
	const { page, data, taskKey } = props;
	const { board, layout, activity, filters, rows } = data;
	// The same number as the "Needs you" lane's count (needsYouCount).
	const waiting = useMemo(
		() =>
			needsYouTotal(
				pageLayout(layout.layout, layout.error, rows ?? []),
				rows ?? [],
			),
		[layout.layout, layout.error, rows],
	);

	// The same number as the "Review" lane's count (ADR 0082).
	const review = useMemo(
		() =>
			reviewTotal(
				pageLayout(layout.layout, layout.error, rows ?? []),
				rows ?? [],
			),
		[layout.layout, layout.error, rows],
	);
	const questions = useMemo(() => questionCount(rows ?? []), [rows]);
	// «Ждут меня»: exactly what Focus shows, decisions and start questions not put off (focusQueue, ADR 0094).
	const focus = useMemo(() => {
		const shown = pageLayout(layout.layout, layout.error, rows ?? []);
		const laneOf = (row: { stage: string }) =>
			shown ? laneOfStage(shown, row.stage) : undefined;

		return queueCount(focusQueue(rows ?? [], laneOf, readSnoozed()));
	}, [layout.layout, layout.error, rows]);

	return (
		<Header
			tracker={page.tracker}
			trackers={page.trackers}
			view={page.view}
			filters={filters.filters}
			setFilters={filters.setFilters}
			labels={filters.labels}
			search={props.search}
			error={board.error ?? activity.error ?? layout.error}
			retry={() => {
				board.store.refetch();
				page.reloadTrackers?.();
			}}
			onProject={(value) => page.go(value, page.view, null)}
			onView={(next) => page.tracker && page.go(page.tracker.id, next, taskKey)}
			onNewTask={props.newTask.toggle}
			newTaskOpen={props.newTask.open}
			screen={props.screen}
			needsYou={waiting}
			focus={focus}
			review={review}
			questions={questions}
			extra={props.extra}
		/>
	);
};
