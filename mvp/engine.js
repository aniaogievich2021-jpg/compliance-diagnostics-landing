/*
 * Движок расчёта самодиагностики. Чистая функция, без DOM и без побочных эффектов.
 * Вес, границы цветов и формулировки берутся из банка (bank.js), здесь их нет.
 *
 * diagnose(bank, answers) -> результат
 *   answers: массив по направлениям (порядок как в банке), в каждом массив по вопросам.
 *            Ответ: 3 / 2 / 1 / 0, "na" (не применимо) или null/undefined (пропущено).
 *            «Не применимо» и пропуск одинаково исключают вопрос из расчёта.
 */
var ENGINE_DISCLAIMER = "Самооценка, не юридическое заключение и не гарантия соответствия.";
var ENGINE_COLOR_CODE = { green: "З", yellow: "Ж", red: "К", gray: "-" };
var ENGINE_COLOR_WORD = { green: "зелёный", yellow: "жёлтый", red: "красный", gray: "не оценено" };

function diagnose(bank, answers) {
  var th = bank.thresholds;
  var directions = bank.directions.map(function (d, i) {
    var given = (answers && answers[i]) || [];
    var details = d.questions.map(function (q, k) {
      var v = given[k];
      var counted = typeof v === "number" && isFinite(v);
      return { question: q, answer: v === undefined ? null : v, score: counted ? v : null, counted: counted };
    });
    var used = details.filter(function (x) { return x.counted; });
    var score = used.length ? used.reduce(function (s, x) { return s + x.score; }, 0) / used.length : null;
    var color = score === null ? "gray" : score >= th.green ? "green" : score >= th.yellow ? "yellow" : "red";
    var note = used.length === 0 ? "unrated" : used.length === 1 && d.questions.length > 1 ? "single" : null;
    return {
      index: i, id: d.id, name: d.name, weight: d.weight, weakSupport: !!d.weakSupport,
      basis: d.basis, basisLabel: bank.basisLabels[d.basis],
      gap: d.gap, checkFirst: d.checkFirst,
      score: score, color: color, colorWord: ENGINE_COLOR_WORD[color], note: note, details: details
    };
  });

  // Топ-5: только красные и жёлтые; оценка по возрастанию, при равенстве выше вес, затем порядок в списке.
  var top5 = directions
    .filter(function (d) { return d.color === "red" || d.color === "yellow"; })
    .sort(function (a, b) { return a.score - b.score || b.weight - a.weight || a.index - b.index; })
    .slice(0, 5);

  var unratedCount = directions.filter(function (d) { return d.color === "gray"; }).length;

  var map = directions.map(function (d) { return (d.index + 1) + " " + ENGINE_COLOR_CODE[d.color]; }).join(", ");
  var topNames = top5.length ? top5.map(function (d) { return d.name; }).join("; ") : "красных и жёлтых направлений нет";
  var mailSummary = "Самодиагностика.\n" +
    "Карта (З зелёный, Ж жёлтый, К красный): " + map + ".\n" +
    "Топ-5: " + topNames + ".\n" +
    (unratedCount ? "Не оценено: " + unratedCount + ".\n" : "") +
    "Самооценка, не заключение.";

  var lines = ["Результат самодиагностики ПОД/ФТ", ""];
  directions.forEach(function (d) {
    lines.push((d.index + 1) + ". " + d.name + ": " + d.colorWord + (d.note === "single" ? " (по одному вопросу)" : ""));
  });
  lines.push("", top5.length ? "Топ-5 рисков:" : "Красных и жёлтых направлений нет.");
  top5.forEach(function (d, n) {
    lines.push((n + 1) + ". " + d.name + " (" + d.colorWord + (d.weakSupport ? ", ориентир, а не норма" : "") + ")",
      "   Вероятный пробел: " + d.gap, "   Что проверить первым: " + d.checkFirst);
  });
  if (unratedCount) lines.push("", "Не оценено направлений: " + unratedCount + ".");
  lines.push("", ENGINE_DISCLAIMER + " Настоящая оценка делается по выборке кейсов.");
  var copyText = lines.join("\n");

  return { directions: directions, top5: top5, unratedCount: unratedCount, mailSummary: mailSummary, copyText: copyText, disclaimer: ENGINE_DISCLAIMER };
}

if (typeof window !== "undefined") window.diagnose = diagnose;
if (typeof module !== "undefined" && module.exports) module.exports = { diagnose: diagnose };
