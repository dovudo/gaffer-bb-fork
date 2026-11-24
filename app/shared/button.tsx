import type { ButtonHTMLAttributes, Ref } from "react";

// Classes of the toolbar's small text fields.
export const CONTROL =
	"h-7 rounded border border-border bg-transparent px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export type ButtonTone =
	| "default"
	| "primary"
	| "success"
	| "warning"
	| "danger"
	| "ghost";

const BUTTON_TONE: Record<ButtonTone, string> = {
	default:
		"border-border bg-muted/50 text-foreground hover:bg-muted hover:border-foreground/20 active:bg-accent",
	primary:
		"border-primary bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary/80",
	success:
		"border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 hover:border-emerald-500/60 active:bg-emerald-500/25",
	warning:
		"border-amber-400/40 bg-amber-400/10 text-amber-400 hover:bg-amber-400/20 hover:border-amber-400/60 active:bg-amber-400/25",
	danger:
		"border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:border-destructive/60 active:bg-destructive/25",
	ghost:
		"border-transparent bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground active:bg-accent/70",
};

// The one box every toolbar and card control shares (phase E): height, radius, border, padding, type. No shadow:
// a control is flat, so a button, a pill and «⋯» line up.
export const CONTROL_BOX =
	"inline-flex h-7 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium";

// Linear-style button: tones, hover/active/disabled states, and a spinner while `loading` (disabled then, so
// it never sends twice). `ref` reaches the button (React 19 passes it as a prop).
export const Button = ({
	tone = "default",
	loading = false,
	className = "",
	children,
	disabled,
	...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
	tone?: ButtonTone;
	loading?: boolean;
	ref?: Ref<HTMLButtonElement>;
}) => (
	<button
		type="button"
		{...rest}
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		className={`${CONTROL_BOX} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_TONE[tone]} ${className}`}
	>
		{loading && (
			<span
				aria-hidden
				className="size-3 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
			/>
		)}
		{children}
	</button>
);
