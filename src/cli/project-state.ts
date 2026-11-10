import { Stage, type Store } from "../store/index.js";

const CLOSED: readonly string[] = [Stage.Done, Stage.Canceled];

// Tasks of the project that are not done or cancelled.
export const openTasks = (store: Pick<Store, "listTasks">, projectId: string) =>
	store.listTasks({ projectId }).filter((task) => !CLOSED.includes(task.stage))
		.length;
