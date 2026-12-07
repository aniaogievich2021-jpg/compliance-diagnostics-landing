/* Интерфейс самодиагностики: только показывает данные и передаёт ответы движку (engine.js). Цвета и статусы считает движок. */
(function () {
  var B = window.QUESTION_BANK, diagnose = window.diagnose;
  var N = B.directions.length;
  var app = document.getElementById("app");
  var CLS = { green: "g", yellow: "y", red: "r", gray: "n" };
  var MAIL = "hanna.ahiyevich@gmail.com", TG = "https://t.me/hannaahiyevich";

  var state;
  function reset() { state = { screen: "start", step: 0, answers: B.directions.map(function () { return [null, null]; }), skipped: B.directions.map(function () { return false; }) }; }
  reset();

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(x) { return String(x.toFixed(1)).replace(".", ","); }
  function go(screen, step) {
    if (screen) state.screen = screen;
    if (step !== undefined) state.step = step;
    render();
    var h = app.querySelector("h1, h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); }
    window.scrollTo(0, 0);
  }
  function finalAnswers() { return state.answers.map(function (a, i) { return state.skipped[i] ? [null, null] : a; }); }

  function renderStart() {
    app.innerHTML =
      '<span class="kicker">Экспресс-самооценка · 15 направлений</span>' +
      "<h1>Самодиагностика ПОД/ФТ</h1>" +
      "<p>Коротко ответьте на вопросы по 15 направлениям и получите карту проблем в цветах светофора и пять главных рисков, с которых стоит начать.</p>" +
      '<ul class="facts">' +
      "<li><b>Около 15 минут</b>по одному направлению на экране, можно вернуться и поправить ответ.</li>" +
      "<li><b>Ответы не покидают браузер</b>ничего не отправляется и не сохраняется. Если обновить страницу, опрос начнётся заново.</li>" +
      "<li><b>Методология на Рекомендациях ФАТФ</b>с опытом работы в Республике Беларусь.</li>" +
      "</ul>" +
      '<p class="note"><b>Не юридическое заключение, не гарантия.</b> Это самооценка: она показывает, куда смотреть, но не заменяет оценку по выборке реальных кейсов.</p>' +
      '<p class="muted">Если вы не знаете ответа, выбирайте «Нет / не знаю»: это засчитывается как 0, потому что отсутствие информации само по себе находка. «Не применимо» исключает вопрос из расчёта.</p>' +
      '<div class="actions"><button class="btn" id="begin" type="button">Начать</button></div>';
    document.getElementById("begin").onclick = function () { go("quiz", 0); };
  }

  function renderQuiz() {
    var i = state.step, d = B.directions[i], pct = Math.round(i / N * 100);
    var h = '<div class="progress"><span><b>Направление ' + (i + 1) + " из " + N + '</b></span><div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + N + '" aria-valuenow="' + i + '" aria-label="Прогресс"><i style="width:' + pct + '%"></i></div></div>' +
      "<h2>" + esc(d.name) + "</h2>" +
      (d.weakSupport ? '<p><span class="tag warn">ориентир, а не норма</span></p>' : "");
    d.questions.forEach(function (q, k) {
      var cur = state.skipped[i] ? null : state.answers[i][k];
      h += "<fieldset><legend>" + esc(q) + "</legend>";
      B.answers.forEach(function (a) {
        h += '<label class="opt"><input type="radio" name="q' + k + '" value="' + a.score + '"' + (cur === a.score ? " checked" : "") + "><span>" + esc(a.label) + "</span></label>";
      });
      h += '<label class="opt na"><input type="radio" name="q' + k + '" value="na"' + (cur === "na" ? " checked" : "") + "><span>Не применимо</span></label></fieldset>";
    });
    h += '<p class="muted small">Вопрос без ответа не учитывается в расчёте.</p><div class="nav">' +
      (i > 0 ? '<button class="btn btn-alt" id="back" type="button">Назад</button>' : "") +
      '<button class="btn" id="next" type="button">' + (i === N - 1 ? "Показать результат" : "Дальше") + "</button>" +
      '<button class="link" id="skip" type="button">Пропустить направление</button></div>';
    app.innerHTML = h;
    function save() {
      d.questions.forEach(function (_, k) {
        var r = app.querySelector('input[name="q' + k + '"]:checked');
        state.answers[i][k] = r ? (r.value === "na" ? "na" : Number(r.value)) : null;
      });
      state.skipped[i] = false;
    }
    function advance() { if (i === N - 1) go("result"); else go("quiz", i + 1); }
    document.getElementById("next").onclick = function () { save(); advance(); };
    document.getElementById("skip").onclick = function () { state.skipped[i] = true; state.answers[i] = [null, null]; advance(); };
    var back = document.getElementById("back");
    if (back) back.onclick = function () { save(); go("quiz", i - 1); };
  }

  function tileHtml(d) {
    return '<li class="t ' + CLS[d.color] + '"><i>' + (d.index + 1) + "</i><span>" + esc(d.name) + "</span><em>" + (d.color === "green" ? "✓ " : d.color === "yellow" ? "! " : d.color === "red" ? "✕ " : "– ") + esc(d.colorWord) + "</em></li>";
  }

  function renderResult() {
    var r = diagnose(B, finalAnswers());
    var subject = encodeURIComponent("После самодиагностики");
    var mailto = "mailto:" + MAIL + "?subject=" + subject + "&body=" + encodeURIComponent(r.mailSummary);
    var h = "<h1>Ваша карта проблем</h1>" +
      '<p class="note"><b>Не юридическое заключение, не гарантия.</b> Это самооценка по вашим ответам. Настоящая оценка делается по выборке реальных кейсов: ответы показывают, куда смотреть, а не подтверждают соответствие.</p>' +
      '<div class="map"><div class="map-head"><span>Карта проблем</span><small>Самооценка, не заключение</small></div><ul class="tiles">' +
      r.directions.map(tileHtml).join("") + "</ul>" +
      '<p class="legend"><span><i style="background:var(--green)"></i>✓ в порядке</span><span><i style="background:var(--yellow)"></i>! требует внимания</span><span><i style="background:var(--red)"></i>✕ критично</span><span><i style="background:var(--gray)"></i>– не оценено</span></p></div>';
    h += "<p><b>Не оценено направлений: " + r.unratedCount + " из " + N + ".</b>" +
      (r.unratedCount ? " Картина неполная: серые направления не попали в топ-5." : "") + "</p>";
    var unknownCount = 0;
    r.directions.forEach(function (d) { d.details.forEach(function (x) { if (x.counted && x.score === 0) unknownCount++; }); });
    h += '<p class="note"><b>«Нет, не знаю» — тоже находка.</b> ' +
      (unknownCount ? "Таких ответов у вас: " + unknownCount + ". Они засчитаны как 0: " : "Такой ответ засчитывается как 0: ") +
      "если вы не знаете, как устроен процесс, это уже зона риска.</p>";

    h += "<h2>Топ-5 рисков</h2>";
    if (!r.top5.length) h += "<p>Красных и жёлтых направлений нет. Это хороший знак, но помните, что это самооценка.</p>";
    r.top5.forEach(function (d, n) {
      h += '<article class="risk"><h3>' + (n + 1) + ". " + esc(d.name) + ' <span class="tag"><span class="dot ' + CLS[d.color] + '"></span>' + esc(d.colorWord) + "</span>" +
        (d.weakSupport ? ' <span class="tag warn">ориентир, а не норма</span>' : "") + "</h3>" +
        "<dl><dt>В чём вероятный пробел</dt><dd>" + esc(d.gap) + "</dd><dt>Что проверить первым</dt><dd>" + esc(d.checkFirst) + "</dd></dl>" +
        '<p class="muted small" style="margin:8px 0 0">Основание: ' + esc(d.basisLabel) + "</p></article>";
    });

    h += "<h2>Расшифровка по направлениям</h2><p class=\"muted small\">Оценка направления: среднее баллов учтённых ответов (3, 2, 1, 0). Общего балла нет.</p>";
    r.directions.forEach(function (d) {
      h += "<details><summary>" + (d.index + 1) + ". " + esc(d.name) + ' <span class="tag"><span class="dot ' + CLS[d.color] + '"></span>' + esc(d.colorWord) + "</span>" +
        (d.note === "single" ? ' <span class="tag warn">оценено по одному вопросу</span>' : "") + "</summary>" +
        '<table><tr><th>Вопрос</th><th>Ответ</th></tr>' + d.details.map(function (x) {
          var a = x.counted ? esc(B.answers.filter(function (o) { return o.score === x.score; })[0].label) + " (" + x.score + ")" : x.answer === "na" ? "Не применимо, не учитывается" : "Без ответа, не учитывается";
          return "<tr><td>" + esc(x.question) + "</td><td>" + a + "</td></tr>";
        }).join("") + "</table>" +
        "<p style=\"margin-top:10px\">" + (d.score === null ? "Оценки нет: нет ни одного учтённого ответа." : "Оценка направления: <b>" + fmt(d.score) + "</b> из 3.") + "</p>" +
        '<p class="muted small">Основание рекомендации: ' + esc(d.basisLabel) + (d.weakSupport ? ". Ориентир, а не норма." : ".") + "</p></details>";
    });

    h += "<h2>Что дальше</h2><p>Если хотите разобрать результат на реальных кейсах, первая консультация бесплатная.</p>" +
      '<div class="actions"><a class="btn" id="mail" href="' + mailto + '">Записаться на консультацию</a>' +
      '<button class="btn btn-alt" id="copy" type="button">Скопировать результат</button>' +
      '<a class="btn btn-alt" href="' + TG + '" rel="noopener">Написать в Telegram</a></div>' +
      '<p class="toast" id="toast" role="status"></p>' +
      '<p class="muted small">Для Telegram: нажмите «Скопировать результат», откройте чат и вставьте текст.</p>' +
      '<div class="actions"><button class="btn btn-alt" id="again" type="button">Пройти заново</button></div>';
    app.innerHTML = h;

    document.getElementById("copy").onclick = function () {
      var toast = document.getElementById("toast");
      function ok() { toast.textContent = "Результат скопирован. Теперь вставьте его в Telegram."; }
      function fallback() {
        var ta = document.createElement("textarea"); ta.value = r.copyText; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var done = false; try { done = document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        if (done) ok(); else toast.textContent = "Не удалось скопировать автоматически. Выделите текст расшифровки вручную.";
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(r.copyText).then(ok, fallback); else fallback();
    };
    document.getElementById("again").onclick = function () { reset(); go("start"); };
  }

  function render() { (state.screen === "start" ? renderStart : state.screen === "quiz" ? renderQuiz : renderResult)(); }
  render();
})();
