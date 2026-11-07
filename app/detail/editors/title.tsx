import { useState } from "react";
import type { Edit } from "../task-actions/index.js";
import { TitleHeading } from "./title-heading.js";
import { TitleInput } from "./title-input.js";

/** The title as a heading; a click opens an input where Enter saves and Esc cancels. */
export const EditableTitle = (props: {
	title: string;
	locked: boolean;
	onSave: Edit<string>;
}) => {
	const [editing, setEditing] = useState(false);
	const [text, setText] = useState(props.title);
	const [error, setError] = useState<string | null>(null);

	const save = async () => {
		const title = text.trim();

		if (title === "" || title === props.title) {
			setText(props.title);
			setEditing(false);

			return;
		}

		const message = await props.onSave(title);

		setError(message);

		if (message === null) {
			setEditing(false);
		}
	};

	if (!editing) {
		return (
			<TitleHeading
				title={props.title}
				locked={props.locked}
				onEdit={() => {
					setText(props.title);
					setEditing(true);
				}}
			/>
		);
	}

	return (
		<TitleInput
			text={text}
			error={error}
			onChange={setText}
			onSave={() => void save()}
			onCancel={() => {
				setError(null);
				setEditing(false);
			}}
		/>
	);
};
