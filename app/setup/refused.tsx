import { Button } from "../shared/index.js";
import { Lines } from "./preview-parts.js";

// A spec flowPreview refused: its issues and Back.
export const Refused = (props: {
	issues: readonly string[];
	back: () => void;
}) => (
	<section className="flex flex-col gap-2">
		<h3 className="font-medium">This flow cannot be applied</h3>
		<Lines lines={props.issues} className="text-destructive" />
		<div>
			<Button onClick={props.back}>Back</Button>
		</div>
	</section>
);
