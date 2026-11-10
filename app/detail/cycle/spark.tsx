import { sparkLabel, sparkPoints } from "../../../src/ui/index.js";

const WIDTH = 64;
const HEIGHT = 16;
const PAD = 2;

// The criteria passed after each judged round, as a tiny line; the label says the same in numbers.
export const Sparkline = (props: {
	history: readonly number[];
	total: number;
}) => {
	const points = sparkPoints(
		props.history,
		props.total,
		WIDTH - PAD * 2,
		HEIGHT - PAD * 2,
	).map((point) => ({ x: point.x + PAD, y: point.y + PAD }));
	const last = points.at(-1);

	if (!last) {
		return null;
	}

	return (
		<svg
			role="img"
			aria-label={sparkLabel(props.history)}
			width={WIDTH}
			height={HEIGHT}
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			className="shrink-0 text-muted-foreground"
		>
			<title>{sparkLabel(props.history)}</title>
			{points.length > 1 && (
				<polyline
					fill="none"
					stroke="currentColor"
					strokeWidth={1.25}
					points={points.map((point) => `${point.x},${point.y}`).join(" ")}
				/>
			)}
			<circle cx={last.x} cy={last.y} r={2} fill="currentColor" />
		</svg>
	);
};
