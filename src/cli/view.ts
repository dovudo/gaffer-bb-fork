import type { Store, Task } from "../store/index.js";

export const taskView = (store: Store, task: Task) => ({
	...task,
	labels: store.listTaskLabels(task.id),
});
