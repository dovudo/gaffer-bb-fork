import { Chip } from "./chip.js";

const PROJECT_DOTS = [
	"bg-primary",
	"bg-emerald-500",
	"bg-amber-400",
	"bg-orange-400",
	"bg-destructive",
	"bg-violet-400",
	"bg-sky-400",
	"bg-pink-400",
];

const projectDot = (id: string) => {
	let hash = 0;

	for (const char of id) {
		hash = (hash * 31 + char.charCodeAt(0)) | 0;
	}

	return PROJECT_DOTS[Math.abs(hash) % PROJECT_DOTS.length];
};

// `projectId` is the tracker id (the key prefix); `projectName` is what people read.
export const ProjectChip = (props: {
	projectId: string;
	projectName: string;
}) => (
	<Chip title="Project">
		<span
			aria-hidden
			className={`size-2.5 shrink-0 rounded-[3px] ${projectDot(props.projectId)}`}
		/>
		{props.projectName}
		<span className="font-mono text-muted-foreground">{props.projectId}</span>
	</Chip>
);
