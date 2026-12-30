/* Public leaderboard, stored in a shared JSON bin (no login). */
var Board = (function () {
  var BIN = 'https://jsonstorage.com/CmSAGrEA1a9Mnn';
  var KEY = 'pISXvV4xlkjOrAx7XXHYzuJ0WZRQ3v6y';
  var MAX = 200;

  function read() {
    return fetch(BIN + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('read ' + r.status); return r.json(); })
      .then(function (d) { return (d && d.entries) ? d.entries : []; });
  }

  function sortList(list) {
    return list.slice().sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      return a.t - b.t;
    });
  }

  function bestOnly(list) {
    var by = {};
    list.forEach(function (e) {
      if (!e || typeof e.s !== 'number') return;
      var k = String(e.n || '').trim().toLowerCase();
      if (!k) return;
      var cur = by[k];
      if (!cur || e.s > cur.s || (e.s === cur.s && e.t < cur.t)) by[k] = e;
    });
    return sortList(Object.keys(by).map(function (k) { return by[k]; }));
  }

  function submit(entry) {
    return read().then(function (list) {
      list.push(entry);
      var out = bestOnly(list).slice(0, MAX);
      return fetch(BIN, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Bin-Key': KEY },
        body: JSON.stringify({ entries: out })
      }).then(function (r) {
        if (!r.ok) throw new Error('write ' + r.status);
        var rank = out.findIndex(function (e) {
          return e.n === entry.n && e.s === entry.s && e.t === entry.t;
        });
        return { list: out, rank: rank < 0 ? null : rank + 1, total: out.length };
      });
    });
  }

  function medal(i) {
    return i === 1 ? '🥇' : i === 2 ? '🥈' : i === 3 ? '🥉' : String(i);
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function render(el, list, limit, meName) {
    el.innerHTML = '';
    if (!list || !list.length) {
      var p = document.createElement('p');
      p.className = 'muted';
      p.style.fontSize = '13.5px';
      p.textContent = 'لسه محدش خلّص امتحان. كن أول واحد في الترتيب.';
      el.appendChild(p);
      return;
    }
    var shown = list.slice(0, limit || list.length);
    shown.forEach(function (e, i) {
      var row = document.createElement('div');
      row.className = 'brow' + (meName && e.n === meName ? ' me' : '');
      var rk = document.createElement('span');
      rk.className = 'brank';
      rk.textContent = String(i + 1);
      if (i < 3) rk.className = 'brank top' + (i + 1);
      var av = document.createElement('span');
      av.className = 'bava';
      var pa = (window.AVATARS && window.AVATARS[e.a]) || window.AVATARS[0];
      av.textContent = pa.s;
      av.style.background = pa.c;
      av.style.color = '#fff';
      var nm = document.createElement('span');
      nm.className = 'bname';
      nm.textContent = e.n;
      var sc = document.createElement('span');
      sc.className = 'bscore';
      sc.textContent = e.s + '/100';
      var tm = document.createElement('span');
      tm.className = 'btime';
      tm.textContent = fmtTime(e.t || 0);
      row.append(rk, av, nm, sc, tm);
      el.appendChild(row);
    });
  }

  return { read: read, submit: submit, render: render, sortList: sortList, bestOnly: bestOnly };
})();
