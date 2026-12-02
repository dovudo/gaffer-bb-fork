import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { OFFLINE, plainError } from "../../src/ui/index.js";
import { TooltipBubble, tooltipHandlers, useTooltip } from "../shared/index.js";

// A new error other than «Gaffer did not answer» shows once as a toast; the dot stays while it lasts.
const useErrorToast = (error: string | null) => {
	const last = useRef<string | null>(null);

	useEffect(() => {
		const text = error === null ? null : plainError(error);

		if (text !== null && text !== last.current && text !== OFFLINE) {
			toast.error(text);
		}

		last.current = text;
	}, [error]);
};

// The page's load error as a small red dot at the right end of the toolbar: the tooltip says what is wrong, a
// press tries again. Screen readers hear the error once.
export const ErrorDot = (props: {
	error: string | null;
	retry: () => void;
}) => {
	const tip = useTooltip();
	const ref = useRef<HTMLButtonElement>(null);

	useErrorToast(props.error);

	if (props.error === null) {
		return null;
	}

	const text = plainError(props.error);

	return (
		<>
			<span role="alert" className="sr-only">
				{text}
			</span>
			<button
				ref={ref}
				type="button"
				aria-label={`${text} Повторить`}
				{...tooltipHandlers(tip)}
				onClick={props.retry}
				className="inline-flex size-7 items-center justify-center rounded-md hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<span aria-hidden className="size-2.5 rounded-full bg-destructive" />
			</button>
			{tip.open && (
				<TooltipBubble
					id={tip.id}
					anchor={ref.current}
					text={`${text}\nНажмите, чтобы повторить.`}
				/>
			)}
		</>
	);
};
