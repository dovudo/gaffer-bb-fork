// Sixteen clearly different project colours, readable on dark and light boards.
export const PROJECT_PALETTE: readonly string[] = [
	"#3b82f6",
	"#f97316",
	"#10b981",
	"#e11d48",
	"#a855f7",
	"#eab308",
	"#06b6d4",
	"#ec4899",
	"#84cc16",
	"#6366f1",
	"#b45309",
	"#14b8a6",
	"#f43f5e",
	"#64748b",
	"#22c55e",
	"#c026d3",
];

const GOLDEN_ANGLE = 137.508;
const LIGHTNESS = [50, 70, 36];
const SATURATION = [75, 50, 90];
// Tuned with LIGHTNESS and SATURATION so the first 40 colours stay farthest apart (project-color.test.ts).
const HUE_OFFSET = 171;

// The colour of the project at `index` in the projects list: the palette first, then golden-angle hues
// whose lightness and saturation also step, so neighbours stay apart.
export const projectColor = (index: number): string => {
	const listed = PROJECT_PALETTE[index];

	if (listed !== undefined) {
		return listed;
	}

	const step = index - PROJECT_PALETTE.length;
	const hue = (step * GOLDEN_ANGLE + HUE_OFFSET) % 360;
	const lightness = LIGHTNESS[step % LIGHTNESS.length];
	const saturation =
		SATURATION[Math.floor(step / LIGHTNESS.length) % SATURATION.length];

	return `hsl(${hue.toFixed(1)} ${saturation}% ${lightness}%)`;
};

// The colour of a project as `projects` lists it: by its colour index (its place among all projects, archived
// ones too), so archiving another project never changes it; the list position for an older server.
export const trackerColor = (
	tracker: { colorIndex?: number | undefined },
	position: number,
): string => projectColor(tracker.colorIndex ?? position);
