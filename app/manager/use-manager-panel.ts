import { type RefObject, useCallback, useEffect, useState } from "react";
import { isTyping } from "../../src/ui/index.js";

// Whether the manager's panel is shown in place of the task's. Opening a task or a thread brings the task's panel
// back; Escape outside a text box closes it before the page keys see the key.
export const useManagerPanel = (
	root: RefObject<HTMLElement | null>,
	taskKey: string | null,
	thread: string | null,
) => {
	const [open, setOpen] = useState(false);
	const close = useCallback(() => setOpen(false), []);
	const toggle = useCallback(() => setOpen((current) => !current), []);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new task or thread is the reason to close
	useEffect(() => {
		setOpen(false);
	}, [taskKey, thread]);

	useEffect(() => {
		if (!open) {
			return;
		}

		const onKey = (event: KeyboardEvent) => {
			const target = event.target;

			if (
				event.key === "Escape" &&
				!isTyping(target) &&
				target instanceof Node &&
				root.current?.contains(target)
			) {
				event.stopPropagation();
				setOpen(false);
			}
		};

		window.addEventListener("keydown", onKey, true);

		return () => window.removeEventListener("keydown", onKey, true);
	}, [open, root]);

	return { open, close, toggle };
};

export type ManagerPanelState = ReturnType<typeof useManagerPanel>;
