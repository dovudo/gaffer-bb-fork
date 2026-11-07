import { useState } from "react";
import type { Edit } from "../task-actions/index.js";

export const useLabels = (labels: string[], onChange: Edit<string[]>) => {
	const [text, setText] = useState("");
	const [error, setError] = useState<string | null>(null);

	const change = async (labels: string[]) => {
		const message = await onChange(labels);

		setError(message);

		return message;
	};

	const add = () => {
		const label = text.trim();

		if (label === "") {
			return;
		}

		if (labels.includes(label)) {
			setText("");

			return;
		}

		void change([...labels, label]).then((message) => {
			if (message === null) {
				setText("");
			}
		});
	};

	return { text, setText, error, add, change };
};
