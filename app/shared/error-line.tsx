import { plainError } from "../../src/ui/index.js";

// A failed action's message next to its control, in plain words with what to do next (plainError).
export const ErrorLine = (props: { message: string | null | undefined }) =>
	props.message ? (
		<p role="alert" className="text-xs text-destructive">
			{plainError(props.message)}
		</p>
	) : null;
