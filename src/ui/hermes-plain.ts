import { plainCleaned } from "./plain-clean.js";

// The question and option labels of a Hermes card as the owner reads them: Gaffer does not write Hermes' review,
// so a text that fails the plain check is shown cleaned, and `originals` keeps what Hermes wrote for the details.
export const hermesPlain = (question: string, labels: readonly string[]) => {
	const asked = plainCleaned(question);
	const options = labels.map((label) => plainCleaned(label));
	const changed = options.flatMap((item, index) =>
		item.cleaned ? [labels[index] ?? ""] : [],
	);

	return {
		question: asked.text,
		labels: options.map((item) => item.text),
		originals: [
			asked.cleaned ? `Вопрос Hermes как есть: ${question}` : "",
			changed.length > 0
				? `Варианты Hermes как есть: ${changed.join(" · ")}`
				: "",
		].filter((line) => line !== ""),
	};
};
