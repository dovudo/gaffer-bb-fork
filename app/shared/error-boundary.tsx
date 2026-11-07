import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "./button.js";

interface Props {
	// What failed, in words: "board", "task detail".
	label: string;
	// A change clears a caught error, e.g. another task or view.
	resetKey?: unknown;
	children: ReactNode;
}

interface State {
	error: unknown;
	failed: boolean;
}

const errorText = (error: unknown) =>
	error instanceof Error ? error.message || error.name : String(error);

// Keeps a render error inside one section of the Gaffer tab. React error boundaries can
// only be class components.
export class ErrorBoundary extends Component<Props, State> {
	state: State = { error: null, failed: false };

	static getDerivedStateFromError(error: unknown): State {
		return { error, failed: true };
	}

	componentDidCatch(error: unknown, info: ErrorInfo) {
		// The plugin SDK has no logger in the app; the console is where bb's devtools look.
		console.error(
			`Gaffer: the ${this.props.label} failed to render`,
			error,
			info.componentStack,
		);
	}

	componentDidUpdate(previous: Props) {
		if (this.state.failed && previous.resetKey !== this.props.resetKey) {
			this.reset();
		}
	}

	reset = () => this.setState({ error: null, failed: false });

	render() {
		if (!this.state.failed) {
			return this.props.children;
		}

		return (
			<div role="alert" className="flex flex-col items-start gap-2 p-6 text-sm">
				<p>The {this.props.label} failed to render.</p>
				<p className="font-mono text-xs text-destructive">
					{errorText(this.state.error)}
				</p>
				<Button onClick={this.reset}>Try again</Button>
			</div>
		);
	}
}
