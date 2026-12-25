// Cheap, local operation frames. Match an action AND its arguments/constraints;
// a topic noun by itself is not evidence that the user wants to design anything.
type Frame = "literal" | "reconcile" | "recover";

function isLiteralOperand(raw: string): boolean {
  const value = raw.trim().replace(/[?!.]+$/u, "").trim();
  if (!value || value.length > 180) return false;
  // A quoted payload can contain verbs. Instructions AFTER its closing quote cannot.
  if (/^(?:"[^"\n]+"|«[^»\n]+»|“[^”\n]+”|'[^'\n]+'|\x60[^\x60\n]+\x60)$/u.test(value)) return true;
  return /^[\p{L}\p{N}_-]+(?:\s+[\p{L}\p{N}_-]+){0,4}$/u.test(value) &&
    !/(?:^|\s)(?:and|then|also|in|my|our|entire|file|repository|codebase|и|затем|потом|файле|файлах|репозитории|проекте|моём|нашем)(?:\s|$)/iu.test(value);
}

function literalOperation(text: string): boolean {
  // "how many ..." and a request about a textual unit must BOTH be present.
  const operand = text.match(/^(?:(?:please|пожалуйста),?\s+)?(?:(?:скол?ь?ко|посчитай|сосчитай|подсчитай)\s+(?:букв(?:ы)?|символ(?:ы|ов)|слов(?:а)?|строк(?:и)?)\s+в\s+(?:(?:слове|фразе|строке|названии|выражении)\s+)?|(?:how\s+many|count(?:\s+the)?)\s+(?:letters|characters|words|lines)\s+(?:are\s+(?:there\s+)?)?in\s+(?:(?:the\s+)?(?:word|phrase|string|title|expression)\s+)?)(.+)$/iu)?.[1];
  if (operand && isLiteralOperand(operand)) return true;
  const transform = text.match(/^(?:(?:напиши|запиши)\s+(.+?)\s+(?:заглавными|строчными)(?:\s+буквами)?|(?:write|convert|put)\s+(.+?)\s+(?:in|to)\s+(?:uppercase|lowercase))[?!.]*$/iu);
  return !!transform && isLiteralOperand(transform[1] ?? transform[2] ?? "");
}

export function classifyOperationFrame(text: string): Frame | null {
  if (literalOperation(text)) return "literal";
  // A practical decision must be requested, not just a description of a fault.
  const decision = /(?:как\s|каким\s+способом|что\s+делать|предложи|спроектируй|обеспеч|разработай|\b(?:how|what should|suggest|design|ensure|reconcile|prevent)\b)/iu.test(text);
  if (!decision) return null;
  const sharedState = /файл|документ|запис[ьи]|данн(?:ые|ых)|плат[её]ж|списан|заказ|правк|копи[июя]|верси[июя]|брон[ьи]|сч[её]т|\b(?:files?|documents?|records?|orders?|payments?|data|accounts?|bookings?|versions?|copies|entries|entry|balances?)\b/iu.test(text);
  if (!sharedState) return null;
  const mutation = /измен|отредакт|редактир|удали|записа|исправи|сохранил|обновил|перезапис|перезапиш|\b(?:overwrit(?:e|ing)|edit(?:ed|ing)?|modif(?:ied|y)|chang(?:ed|e)|delet(?:ed|e)|updat(?:ed|e)|wrote|overwr(?:ite|ote))\b/iu.test(text);
  const parties = /(?:два|две|оба|обе|несколько|разные)\s+(?:устройств|телефон|ноутбук|клиент|пользовател|человек|редактор|сотрудник|компьютер|копии|реплик)|(?:на\s+одном|один\s+(?:пользователь|клиент)).{1,110}(?:на\s+другом|другой)|\b(?:two|both|multiple|different)\s+(?:devices|phones|computers|laptops|clients|people|users|editors|replicas|copies)|\bon one\b.{1,110}\bon (?:the )?other\b/iu.test(text);
  const divergence = /без\s+(?:интернета|связи)|офлайн|независимо|одновременно|один\s+(?:и\s+тот\s+же\s+)?(?:файл|документ|заказ)|одну\s+(?:и\s+ту\s+же\s+)?запись|на\s+другом|друг\s+друга|\b(?:offline|independently|concurrently|same|disconnected|separately)\b/iu.test(text);
  const reconcile = /синхрониз|объедин|согласова|совмести|слияние|не\s+перезапиш|не\s+потерять|без\s+потер|сохранить\s+(?:обе|оба|все|правки)|\b(?:merge|reconcile|synchroni[sz]e|sync|preserve|keep both|avoid losing|without losing)\b/iu.test(text);
  if (mutation && parties && divergence && reconcile) return "reconcile";
  // Partial execution + integrity requirement: a recovery strategy, not an ordinary save/copy.
  const fault = /(?:сбо[йяеию]|оборвал|прервал|упал|отключил|ответ\s+(?:потерял|пропал|не\s+дош)|\b(?:crash(?:ed|es)?|interrupted|tim(?:e|es|ed|ing) out|timeouts?|lost (?:the )?(?:reply|response|acknowledg(?:e)?ment)|power fail(?:ed|s)?)\b)/iu.test(text);
  const integrity = /(?:не\s+(?:потеря|списа|созда.{0,20}дважды|повтори)|без\s+(?:потер|дубликат)|избежать\s+(?:двойн|повторн)|ровно\s+один\s+раз|сохранить\s+(?:стар|предыдущ)|\b(?:without (?:losing|duplicat\w*)|(?:avoid|prevent) (?:losing|double|duplicat\w*)|exactly once|keep (?:the )?(?:original|old)|not (?:charge|apply).{0,16}twice)\b)/iu.test(text);
  return fault && integrity ? "recover" : null;
}
