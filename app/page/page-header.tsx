import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useMemo } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { needsYou } from "../../src/ui/index.js";
import { createGoal, createTask } from "./create-task.js";
import { Header } from "./header.js";
import type { PageHeaderProps } from "./types-header.js";

// Header with props assembled from the page, its data, the panel route and the screen.
export const PageHeader = (props: PageHeaderProps): ReactNode => {
	const { page, data, taskKey } = props;
	const { board, layout, activity, filters, rows } = data;
	const rpc = useRpc<typeof rpcContract>();
	const waiting = useMemo(() => (rows ?? []).filter(needsYou).length, [rows]);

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
			onProject={(value) => page.go(value, page.view, null)}
			onView={(next) => page.tracker && page.go(page.tracker.id, next, taskKey)}
			onCreate={createTask(board.store, props.openTask)}
			onGoal={createGoal(rpc, props.openTask)}
			screen={props.screen}
			needsYou={waiting}
		/>
	);
};
