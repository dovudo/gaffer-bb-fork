import { type ComponentProps, useEffect, useState } from "react";
import { CONFIRM_WINDOW_MS, confirmLabel } from "../../src/ui/index.js";
import { Button } from "./button.js";

// A Button that, with `confirm`, runs onClick only on a second press within CONFIRM_WINDOW_MS; the first
// press turns its label into "Точно? <label>". Leaving the button or waiting disarms it.
export const ConfirmButton = (
	props: Omit<ComponentProps<typeof Button>, "children"> & {
		confirm: boolean;
		label: string;
	},
) => {
	const { confirm, label, onClick, onBlur, ...rest } = props;
	const [armed, setArmed] = useState(false);

	useEffect(() => {
		if (!armed) {
			return;
		}

		const timer = setTimeout(() => setArmed(false), CONFIRM_WINDOW_MS);

		return () => clearTimeout(timer);
	}, [armed]);

	return (
		<Button
			{...rest}
			aria-live={confirm ? "polite" : undefined}
			onBlur={(event) => {
				setArmed(false);
				onBlur?.(event);
			}}
			onClick={(event) => {
				if (confirm && !armed) {
					setArmed(true);

					return;
				}

				setArmed(false);
				onClick?.(event);
			}}
		>
			{armed ? confirmLabel(label) : label}
		</Button>
	);
};
