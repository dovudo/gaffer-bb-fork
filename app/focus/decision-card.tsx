import { ErrorLine } from "../shared/index.js";
import { CardBody, type CardProps } from "./card-body.js";
import { useCard } from "./use-card.js";

// The selected task as one large decision card, once its data is read.
export const DecisionCard = (props: CardProps) => {
	const { model, error } = useCard(props.row, props.layout, props.board);

	if (model === null) {
		return (
			<div className="min-w-0 flex-1 rounded-lg border border-border p-4 text-sm text-muted-foreground">
				{error ? <ErrorLine message={error} /> : "Загружаю…"}
			</div>
		);
	}

	return (
		<div className="min-w-0 flex-1 space-y-2">
			<CardBody {...props} model={model} />
			<ErrorLine message={error} />
		</div>
	);
};
