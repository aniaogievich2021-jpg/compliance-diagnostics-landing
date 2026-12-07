// Запуск: открыть mvp/test/index.html в браузере (двойной клик, без сервера и Node).
// Проверяем только внешнее поведение движка: ответы на входе, статусы, топ-5 и тексты на выходе.
(function () {
const { test, assert } = window.TESTKIT;
const bank = window.QUESTION_BANK;
const diagnose = window.diagnose;

const N = bank.directions.length;
const NA = "na";
// Ответы: массив из 15 пар. fill(a, b) даёт всем направлениям одну и ту же пару.
const fill = (a, b) => bank.directions.map(() => [a, b]);
const colors = (r) => r.directions.map((d) => d.color);
const withDir = (base, i, pair) => base.map((p, k) => (k === i ? pair : p));
const idx = (id) => bank.directions.findIndex((d) => d.id === id);

test("все «Нет» дают красную карту, все «подтверждено» зелёную", () => {
  assert.deepEqual(colors(diagnose(bank, fill(0, 0))), Array(N).fill("red"));
  assert.deepEqual(colors(diagnose(bank, fill(3, 3))), Array(N).fill("green"));
});

test("границы 2,5 и 1,5 и значения вокруг них", () => {
  const c = (a, b) => diagnose(bank, fill(a, b)).directions[0].color;
  assert.equal(c(3, 2), "green");   // 2,5 ровно: зелёный
  assert.equal(c(3, 1), "yellow");  // 2,0
  assert.equal(c(2, 1), "yellow");  // 1,5 ровно: жёлтый
  assert.equal(c(2, 0), "red");     // 1,0
  assert.equal(c(1, 1), "red");     // 1,0
  assert.equal(c(2, 2), "yellow");  // 2,0
});

test("зелёный при двух вопросах бывает только при 3+2 и 3+3", () => {
  const green = [];
  for (const a of [0, 1, 2, 3]) for (const b of [0, 1, 2, 3])
    if (diagnose(bank, fill(a, b)).directions[0].color === "green") green.push([a, b].sort().join("+"));
  assert.deepEqual([...new Set(green)].sort(), ["2+3", "3+3"]);
});

test("границы приходят из банка и меняются в одном месте", () => {
  const strict = { ...bank, thresholds: { green: 3, yellow: 2 } };
  assert.equal(diagnose(strict, fill(3, 2)).directions[0].color, "yellow");
});

test("«не применимо» у одного вопроса: статус по одному ответу и пометка", () => {
  const d = diagnose(bank, withDir(fill(0, 0), 0, [3, NA])).directions[0];
  assert.equal(d.color, "green");
  assert.equal(d.score, 3);
  assert.equal(d.note, "single");
});

test("«не применимо» у обоих или пропуск направления дают серый «не оценено»", () => {
  for (const pair of [[NA, NA], [null, null], [NA, null], [undefined, undefined]]) {
    const d = diagnose(bank, withDir(fill(3, 3), 2, pair)).directions[2];
    assert.equal(d.color, "gray");
    assert.equal(d.score, null);
    assert.equal(d.note, "unrated");
  }
});

test("пропущенный вопрос не считается нулём, а выпадает из расчёта", () => {
  const d = diagnose(bank, withDir(fill(0, 0), 0, [3, null])).directions[0];
  assert.equal(d.score, 3);
  assert.equal(d.note, "single");
});

test("топ-5: только красные и жёлтые, сортировка по оценке по возрастанию", () => {
  let a = fill(3, 3);
  a = withDir(a, idx("kyc"), [1, 0]);          // 0,5 красный
  a = withDir(a, idx("retention"), [1, 1]);    // 1,0 красный
  a = withDir(a, idx("team"), [2, 2]);         // 2,0 жёлтый
  const r = diagnose(bank, a);
  assert.deepEqual(r.top5.map((d) => d.id), ["kyc", "retention", "team"]);
});

test("топ-5: ничья по оценке решается весом, затем порядком в списке", () => {
  let a = fill(3, 3);
  a = withDir(a, idx("governance"), [1, 1]);   // вес 1, раньше в списке
  a = withDir(a, idx("tm"), [1, 1]);           // вес 2
  a = withDir(a, idx("tools"), [1, 1]);        // вес 1, позже
  const r = diagnose(bank, a);
  assert.deepEqual(r.top5.map((d) => d.id), ["tm", "governance", "tools"]);
});

test("топ-5: не больше пяти; меньше пяти красных и жёлтых показывает меньше, зелёными не добивает", () => {
  assert.equal(diagnose(bank, fill(0, 0)).top5.length, 5);
  assert.equal(diagnose(bank, fill(3, 3)).top5.length, 0);
  assert.equal(diagnose(bank, withDir(fill(3, 3), 0, [0, 0])).top5.length, 1);
});

test("серые в топ-5 не попадают, их число сообщается", () => {
  let a = fill(0, 0);
  a = withDir(a, 0, [null, null]);
  a = withDir(a, 1, [NA, NA]);
  const r = diagnose(bank, a);
  assert.equal(r.unratedCount, 2);
  assert.ok(r.top5.every((d) => d.color !== "gray"));
  assert.ok(!r.top5.some((d) => d.id === bank.directions[0].id));
});

test("расшифровка: видно, какие ответы повлияли на статус", () => {
  const d = diagnose(bank, withDir(fill(3, 3), 0, [3, NA])).directions[0];
  assert.equal(d.details.length, 2);
  assert.equal(d.details[0].question, bank.directions[0].questions[0]);
  assert.equal(d.details[0].counted, true);
  assert.equal(d.details[1].counted, false);
});

test("детерминированность: одинаковый ввод даёт побайтно одинаковый результат", () => {
  const a = withDir(fill(2, 1), 4, [NA, 3]);
  assert.equal(JSON.stringify(diagnose(bank, a)), JSON.stringify(diagnose(bank, a)));
});

test("движок не меняет входные данные", () => {
  const a = fill(2, 1);
  const before = JSON.stringify([a, bank]);
  diagnose(bank, a);
  assert.equal(JSON.stringify([a, bank]), before);
});

test("сводка для письма: коротко, цвета по 15 направлениям и названия топ-5, без расшифровок", () => {
  const r = diagnose(bank, fill(0, 0));
  assert.ok(encodeURIComponent(r.mailSummary).length < 1800, "в mailto: " + encodeURIComponent(r.mailSummary).length);
  for (const d of r.top5) assert.ok(r.mailSummary.includes(d.name));
  assert.ok(!r.mailSummary.includes(r.top5[0].gap));
  assert.ok(!r.mailSummary.includes(r.top5[0].checkFirst));
  for (let i = 1; i <= N; i++) assert.ok(r.mailSummary.includes(i + " "), "нет направления " + i);
});

test("текст для копирования: топ-5 с пробелом и проверкой, оговорка, без общего балла", () => {
  const r = diagnose(bank, fill(0, 0));
  assert.ok(r.copyText.includes(r.top5[0].gap));
  assert.ok(r.copyText.includes(r.top5[0].checkFirst));
  assert.ok(/не юридическое заключение/i.test(r.copyText));
  assert.ok(!/%|общий балл/i.test(r.copyText));
});

test("слабая опора помечается как ориентир, остальные нет", () => {
  const r = diagnose(bank, fill(0, 0));
  const get = (id) => r.directions.find((d) => d.id === id);
  assert.equal(get("antifraud").weakSupport, true);
  assert.equal(get("kyc").weakSupport, false);
  assert.equal(get("kyc").basisLabel, "вывод из риск-ориентированного подхода");
});

// Три профиля из mvp/review.html как регрессия: ожидаемый результат зафиксирован.
const PROFILES = {
  weak: [[0,0],[1,0],[1,1],[0,0],[1,0],[0,1],[0,0],[0,0],[1,0],[0,0],[1,1],[2,1],[1,0],[1,1],[0,1]],
  mid: [[3,2],[2,1],[3,2],[1,2],[3,3],[2,2],[2,1],[1,1],[2,3],[1,0],[3,2],[2,2],[2,1],[3,2],[1,2]],
  strong: [[3,3],[3,3],[3,3],[3,2],[3,3],[3,3],[3,3],[3,3],[3,3],[2,2],[3,3],[3,3],[3,2],[3,3],[NA,3]],
};
const L = { green: "g", yellow: "y", red: "r", gray: "-" };
const map = (r) => r.directions.map((d) => L[d.color]).join("");
const top = (r) => r.top5.map((d) => d.id).join(",");

test("профиль «слабая компания»", () => {
  const r = diagnose(bank, PROFILES.weak);
  assert.equal(map(r), "rrrrrrrrrrryrrr");
  assert.equal(top(r), "kyt,travel-rule,governance,sof-ubo,antifraud");
  assert.equal(r.unratedCount, 0);
});

test("профиль «средняя компания»", () => {
  const r = diagnose(bank, PROFILES.mid);
  assert.equal(map(r), "gygygyyrgrgyygy");
  assert.equal(top(r), "antifraud,travel-rule,kyt,risk-assessment,sof-ubo");
  assert.equal(r.unratedCount, 0);
});

test("профиль «сильная компания»", () => {
  const r = diagnose(bank, PROFILES.strong);
  assert.equal(map(r), "gggggggggyggggg");
  assert.equal(r.directions[14].note, "single");
  assert.equal(top(r), "antifraud");
});

test("сводка для письма укладывается в mailto: даже в худшем случае (длинные названия + не оценено)", () => {
  const longest = bank.directions.map((d, i) => [d.name.length, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map((x) => x[1]);
  const a = bank.directions.map((_, i) => (longest.includes(i) ? [0, 0] : [null, null]));
  const url = "mailto:hanna.ahiyevich@gmail.com?subject=" + encodeURIComponent("После самодиагностики") + "&body=" + encodeURIComponent(diagnose(bank, a).mailSummary);
  assert.ok(url.length < 1800, "длина mailto " + url.length);
});

})();
