// Phrases that say a task has to be checked with examples (English, then Russian). Russian stems are
// matched inside words, so they carry no word boundary. A false hit only adds advice to a prompt.
const ENGLISH = [
	/\bbenchmark(?:s|ing|ed)?\b/,
	/\bevals?\b/,
	/\bevaluat(?:e|es|ed|ing|ion|ions)\b/,
	/\btest[- ](?:cases?|set|sets|corpus|dataset)\b/,
	/\bhold-?outs?\b|\bheld[- ]out\b/,
	/\bdata ?sets?\b/,
	/\baccuracy\b|\bprecision and recall\b|\bf1[- ]score\b/,
	/\bregression (?:gates?|suites?|sets?|runs?|checks?|tests?)\b/,
	/\bclassifiers?\b|\bclassification\b/,
	/\b(?:golden|gold) (?:set|data|labels?)\b|\bground[- ]truth\b/,
	/\bfalse (?:positives?|negatives?)\b/,
	/\b(?:llm|model) (?:quality|answers|outputs?|behaviou?r)\b/,
	/\b(?:llm|model)[- ]as[- ](?:a[- ])?judge\b|\bjudge model\b/,
	/\ba\/b test(?:s|ing)?\b/,
	/\b(?:data|extraction|answer) quality\b/,
	/\bscoring (?:rubric|dimensions?)\b|\brubric\b/,
];

const RUSSIAN = [
	"бенчмарк",
	"прогон",
	"кейс",
	"датасет",
	"набор данных",
	"тестовый набор",
	"тестовая выборк",
	"отложенн",
	"холдаут",
	"точност",
	"классификатор",
	"классификаци",
	"эталон",
	"разметк",
	"ложноположительн",
	"ложноотрицательн",
	"качеств\\S* (?:ответ|модел|классификатор|извлечени)",
	"метрик\\S* (?:качеств|точност)",
	"оценк\\S* (?:качеств|точност|модел|классификатор|ответ|бенчмарк|модул)",
	"оценить (?:качеств|точност|модел|классификатор|ответ|модул)",
	"регрессионн\\S* (?:гейт|набор|прогон|тест|провер)",
].map((stem) => new RegExp(stem));

const normal = (text: string) => text.toLowerCase().replaceAll("ё", "е");

// True when the text is about tests, benchmarks, evaluation or the behaviour of a model, so the checking
// checklist (eval-design.ts) is worth adding to a prompt. Plain code and ops work stays false.
export const involvesEvaluation = (text: string): boolean => {
	const lower = normal(text);

	return [...ENGLISH, ...RUSSIAN].some((pattern) => pattern.test(lower));
};
