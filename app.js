var AVATARS = [
  { s:'\u2605', c:'#f2b01e' }, { s:'\u25CF', c:'#2f80ed' }, { s:'\u25B2', c:'#e4572e' },
  { s:'\u25C6', c:'#9b51e0' }, { s:'\u2665', c:'#e0245e' }, { s:'\u2660', c:'#12263f' },
  { s:'\u2663', c:'#0f7a56' }, { s:'\u2666', c:'#eb5757' }, { s:'\u2600', c:'#f2994a' },
  { s:'\u263E', c:'#5b6b7c' }, { s:'\u271A', c:'#27ae60' }, { s:'\u2726', c:'#00a3c4' }
];
window.AVATARS = AVATARS;

var LS = 'riskExam.v2';
var LP = 'riskExam.profile.v2';
var MINUTES = 60;
var LETTERS = ['A','B','C','D'];
var $ = function (id) { return document.getElementById(id); };

var state = null;
var profile = null;
var tick = null;
var pickedAvatar = 0;

function shuffle(a) {
  var r = a.slice();
  for (var i = r.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = r[i]; r[i] = r[j]; r[j] = t;
  }
  return r;
}
function save() { try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {} }
function load() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
function clear() { try { localStorage.removeItem(LS); } catch (e) {} }
function loadProfile() { try { return JSON.parse(localStorage.getItem(LP) || 'null'); } catch (e) { return null; } }
function saveProfile(p) { try { localStorage.setItem(LP, JSON.stringify(p)); } catch (e) {} }
function fmt(ms) {
  ms = Math.max(0, ms);
  var s = Math.floor(ms / 1000);
  var m = Math.floor(s / 60);
  return (m < 10 ? '0' : '') + m + ':' + (s % 60 < 10 ? '0' : '') + (s % 60);
}
function show(id) {
  ['screen-identity','screen-start','screen-exam','screen-result','screen-board'].forEach(function (s) {
    $(s).style.display = (s === id) ? '' : 'none';
  });
  window.scrollTo({ top: 0 });
}

/* ---------- profile ---------- */
function renderAvatars() {
  var box = $('avatars');
  box.innerHTML = '';
  AVATARS.forEach(function (a, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'av' + (i === pickedAvatar ? ' on' : '');
    b.style.background = a.c;
    b.textContent = a.s;
    b.addEventListener('click', function () {
      pickedAvatar = i;
      Array.prototype.forEach.call(box.children, function (c, j) {
        c.className = 'av' + (j === pickedAvatar ? ' on' : '');
      });
    });
    box.appendChild(b);
  });
}

function openIdentity() {
  var p = loadProfile();
  pickedAvatar = p && typeof p.a === 'number' ? p.a : 0;
  $('name').value = p ? p.n : '';
  renderAvatars();
  show('screen-identity');
}

$('save-profile').addEventListener('click', function () {
  var n = ($('name').value || '').trim().slice(0, 18);
  if (!n) { $('name').focus(); $('name').style.borderColor = '#b3261e'; return; }
  profile = { n: n, a: pickedAvatar };
  saveProfile(profile);
  openStart();
});

$('edit-profile').addEventListener('click', openIdentity);

/* ---------- start ---------- */
function openStart() {
  profile = profile || loadProfile();
  if (!profile) { openIdentity(); return; }
  var pa = AVATARS[profile.a] || AVATARS[0];
  $('hello-ava').textContent = pa.s;
  $('hello-ava').style.background = pa.c;
  $('hello-ava').style.color = '#fff';
  $('hello-name').textContent = profile.n;
  show('screen-start');
  loadMini();
}

function loadMini() {
  var el = $('board-mini');
  el.innerHTML = '<p class="muted" style="font-size:13.5px">بحمّل الترتيب…</p>';
  Board.read().then(function (list) {
    Board.render(el, Board.bestOnly(list), 5, profile && profile.n);
  }).catch(function () {
    el.innerHTML = '<p class="muted" style="font-size:13.5px">مش قادر أجيب الترتيب دلوقتي. جرّب تاني بعدين.</p>';
  });
}

$('open-board').addEventListener('click', function () {
  var el = $('board-full');
  el.innerHTML = '<p class="muted" style="font-size:13.5px">بحمّل الترتيب…</p>';
  show('screen-board');
  Board.read().then(function (list) {
    Board.render(el, Board.bestOnly(list), 200, profile && profile.n);
  }).catch(function () {
    el.innerHTML = '<p class="muted" style="font-size:13.5px">مش قادر أجيب الترتيب دلوقتي. جرّب تاني بعدين.</p>';
  });
});
$('board-back').addEventListener('click', openStart);
$('see-board').addEventListener('click', function () { $('open-board').click(); });

/* ---------- exam ---------- */
function buildOrder() {
  return shuffle(QUESTIONS).map(function (q) {
    var opts = q.o.map(function (t, i) { return { t: t, ok: i === q.a }; });
    return { n: q.n, type: q.t, q: q.q, opts: q.type === 'tf' ? opts : shuffle(opts) };
  });
}

$('start').addEventListener('click', function () {
  state = {
    order: buildOrder(),
    answers: {},
    idx: 0,
    startedAt: Date.now(),
    minutes: MINUTES,
    endsAt: Date.now() + MINUTES * 60000,
    finished: false,
    posted: false
  };
  save();
  openExam();
});

function openExam() {
  show('screen-exam');
  render();
  if (tick) clearInterval(tick);
  tick = setInterval(onTick, 500);
  onTick();
}

function onTick() {
  if (!state || state.finished) return;
  var left = state.endsAt - Date.now();
  var t = $('timer');
  t.textContent = fmt(left);
  t.classList.toggle('warn', left <= 5 * 60000);
  if (left <= 0) finish(true);
}

function render() {
  var item = state.order[state.idx];
  $('c-now').textContent = String(state.idx + 1);
  $('q-kind').textContent = item.type === 'tf' ? 'صح / غلط' : 'اختيار من متعدد';
  $('q-text').textContent = item.q;
  $('prog').style.width = (Object.keys(state.answers).length / state.order.length * 100) + '%';
  $('prev').disabled = state.idx === 0;
  $('next').disabled = state.idx === state.order.length - 1;
  var box = $('q-opts');
  box.innerHTML = '';
  var picked = state.answers[item.n];
  item.opts.forEach(function (o, i) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.type = 'button';
    b.setAttribute('aria-pressed', picked === i ? 'true' : 'false');
    var badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = item.type === 'tf' ? (i === 0 ? 'T' : 'F') : LETTERS[i];
    var txt = document.createElement('span');
    txt.className = 'txt';
    txt.textContent = o.t;
    b.append(badge, txt);
    b.addEventListener('click', function () {
      state.answers[item.n] = i;
      save();
      render();
      if (state.idx < state.order.length - 1) setTimeout(function () {
        if (state && !state.finished && state.answers[item.n] === i) {
          state.idx++; save(); render(); window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 220);
    });
    box.appendChild(b);
  });
}

$('prev').addEventListener('click', function () { if (state.idx > 0) { state.idx--; save(); render(); window.scrollTo({ top: 0 }); } });
$('next').addEventListener('click', function () { if (state.idx < state.order.length - 1) { state.idx++; save(); render(); window.scrollTo({ top: 0 }); } });

function renderGrid() {
  var g = $('grid');
  g.innerHTML = '';
  state.order.forEach(function (it, i) {
    var c = document.createElement('button');
    c.className = 'cell';
    c.type = 'button';
    c.textContent = String(i + 1);
    if (state.answers[it.n] !== undefined) c.classList.add('done');
    if (i === state.idx) c.classList.add('now');
    c.addEventListener('click', function () {
      state.idx = i; save();
      $('gridmodal').classList.remove('open');
      render(); window.scrollTo({ top: 0 });
    });
    g.appendChild(c);
  });
}
$('allq').addEventListener('click', function () { renderGrid(); $('gridmodal').classList.add('open'); });
$('closegrid').addEventListener('click', function () { $('gridmodal').classList.remove('open'); });
$('gridmodal').addEventListener('click', function (e) { if (e.target === $('gridmodal')) $('gridmodal').classList.remove('open'); });

$('submit').addEventListener('click', function () {
  var blank = state.order.length - Object.keys(state.answers).length;
  $('submit-msg').textContent = blank === 0
    ? 'جاوبت على كل الأسئلة. تسلّم وتشوف النتيجة؟'
    : 'فاضل ' + blank + ' سؤال من غير إجابة. تسلّم برضه؟';
  $('submitmodal').classList.add('open');
});
$('cancel-submit').addEventListener('click', function () { $('submitmodal').classList.remove('open'); });
$('confirm-submit').addEventListener('click', function () { $('submitmodal').classList.remove('open'); finish(false); });

/* ---------- finish ---------- */
function finish(auto) {
  if (!state || state.finished) return;
  state.finished = true;
  state.usedMs = Math.min(Date.now() - state.startedAt, state.minutes * 60000);
  state.auto = !!auto;
  save();
  if (tick) clearInterval(tick);
  showResult();
}

function showResult() {
  show('screen-result');
  var right = 0, wrong = 0, blank = 0;
  state.order.forEach(function (it) {
    var a = state.answers[it.n];
    if (a === undefined) { blank++; return; }
    if (it.opts[a] && it.opts[a].ok) right++; else wrong++;
  });
  var total = state.order.length;
  var pct = Math.round(right / total * 100);
  $('ring').style.setProperty('--p', pct);
  $('pct').textContent = pct + '%';
  $('verdict').textContent = pct >= 85 ? 'ممتاز، جاهز للامتحان'
    : pct >= 70 ? 'كويس، محتاج مراجعة سريعة'
    : pct >= 50 ? 'نص نص، راجع الغلطات'
    : 'محتاج تراجع الشيت تاني';

  var st = $('scorestats');
  st.innerHTML = '';
  [['صح', right], ['غلط', wrong], ['مش متجاوب', blank]].forEach(function (pair) {
    var d = document.createElement('div');
    d.className = 'stat';
    var b = document.createElement('b');
    b.textContent = String(pair[1]);
    var sm = document.createElement('small');
    sm.textContent = pair[0];
    d.append(b, sm);
    st.appendChild(d);
  });

  var mins = Math.floor(state.usedMs / 60000), secs = Math.floor((state.usedMs % 60000) / 1000);
  $('timeline').textContent = (state.auto ? 'الوقت خلص، التسليم اتعمل لوحده · ' : '')
    + 'الوقت اللي خدته ' + mins + ' دقيقة و' + secs + ' ثانية';

  postScore(right, pct, Math.round(state.usedMs / 1000));
  renderReview();
}

function postScore(right, pct, secs) {
  var line = $('rankline');
  profile = profile || loadProfile();
  if (!profile) return;
  if (state.posted) return;
  state.posted = true;
  save();
  line.textContent = 'بسجّل نتيجتك في الترتيب…';
  Board.submit({ n: profile.n, a: profile.a, s: right, p: pct, t: secs, d: new Date().toISOString() })
    .then(function (res) {
      line.textContent = res.rank ? 'ترتيبك ' + res.rank + ' من ' + res.total : 'النتيجة اتحفظت في الترتيب';
      line.classList.add('ok');
    })
    .catch(function () {
      line.textContent = 'النتيجة محفوظة على جهازك، بس مش قادر أوصل للترتيب دلوقتي.';
      line.classList.remove('ok');
    });
}

function renderReview() {
  var rev = $('review');
  rev.innerHTML = '';
  var items = state.order.filter(function (it) {
    var a = state.answers[it.n];
    return a === undefined || !(it.opts[a] && it.opts[a].ok);
  });
  $('review-title').textContent = items.length === 0 ? 'كل الإجابات صح' : 'راجع الغلط (' + items.length + ')';
  items.forEach(function (it) {
    var a = state.answers[it.n];
    var d = document.createElement('div');
    d.className = 'rev';
    var tag = document.createElement('span');
    tag.className = 'tag ' + (a === undefined ? 'blank' : 'bad');
    tag.textContent = a === undefined ? 'مش متجاوب' : 'إجابتك غلط';
    var ql = document.createElement('div');
    ql.className = 'qnum';
    ql.textContent = 'سؤال ' + it.n;
    var q = document.createElement('p');
    q.className = 'qtext';
    q.textContent = it.q;
    d.append(tag, ql, q);
    var opts = document.createElement('div');
    opts.className = 'opts';
    it.opts.forEach(function (o, i) {
      var row = document.createElement('div');
      row.className = 'opt';
      var badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = it.type === 'tf' ? (i === 0 ? 'T' : 'F') : LETTERS[i];
      var txt = document.createElement('span');
      txt.className = 'txt';
      txt.textContent = o.t;
      row.append(badge, txt);
      if (o.ok) {
        row.classList.add('correct');
        var t = document.createElement('span');
        t.className = 'tick';
        t.textContent = '✓';
        row.appendChild(t);
      } else if (a === i) {
        row.classList.add('wrong');
        var m = document.createElement('span');
        m.className = 'mine';
        m.textContent = 'إجابتك';
        row.appendChild(m);
      }
      opts.appendChild(row);
    });
    d.appendChild(opts);
    rev.appendChild(d);
  });
}

$('again').addEventListener('click', function () {
  clear();
  state = null;
  if (tick) clearInterval(tick);
  openStart();
});

/* ---------- boot ---------- */
(function boot() {
  profile = loadProfile();
  var saved = load();
  if (saved && saved.order && saved.order.length) {
    state = saved;
    if (state.finished) {
      state.usedMs = state.usedMs || (state.minutes * 60000);
      showResult();
      return;
    }
    if (state.endsAt - Date.now() <= 0) { finish(true); return; }
    openExam();
    return;
  }
  if (profile) openStart(); else openIdentity();
})();
