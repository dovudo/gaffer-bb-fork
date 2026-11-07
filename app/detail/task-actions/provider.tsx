import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { Rpc } from "../../shared/index.js";
import { buildTaskActions } from "./build.js";
import type { TaskActionHelpers, TaskActions } from "./types.js";

const TaskActionsContext = createContext<TaskActions | null>(null);

/** Binds the actions to `taskKey`; the panel must pass memoized helpers. */
export const TaskActionsProvider = (props: {
	rpc: Rpc;
	taskKey: string;
	helpers: TaskActionHelpers;
	children: ReactNode;
}) => {
	const { rpc, taskKey, helpers } = props;
	const value = useMemo(
		() => buildTaskActions(rpc, taskKey, helpers),
		[rpc, taskKey, helpers],
	);

	return (
		<TaskActionsContext.Provider value={value}>
			{props.children}
		</TaskActionsContext.Provider>
	);
};

export const useTaskActions = (): TaskActions => {
	const actions = useContext(TaskActionsContext);

	if (!actions) {
		throw new Error("useTaskActions must be used inside a TaskActionsProvider");
	}

	return actions;
};
