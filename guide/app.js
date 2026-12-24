/* Guide pages: every number below is read at runtime from this repo's own files. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ROOT = '../';
  var GHOST = '<span class="ghostval"><i aria-hidden="true"></i>— · not wired</span>';

  function fetchText(path) {
    return fetch(ROOT + path, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' → HTTP ' + r.status);
      return r.text();
    });
  }
  function parseJsonl(t) { return t.split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return JSON.parse(l); }); }

  /* One loader, four states: loading, error+retry, empty, populated. */
  function panel(el, label, loadFn, isEmpty, render) {
    function run() {
      el.setAttribute('aria-busy', 'true');
      el.innerHTML = '<div class="skel" data-state="loading" style="min-height:160px" role="status"><span class="eyebrow" style="display:block;padding:16px">Loading ' + esc(label) + '…</span></div>';
      loadFn().then(function (d) {
        el.removeAttribute('aria-busy');
        if (isEmpty(d)) { el.innerHTML = '<div class="notice ghostbox state" data-state="empty" role="status"><span>No ' + esc(label) + ' found in the repo. ' + GHOST + '</span></div>'; return; }
        el.innerHTML = '';
        render(d, el);
        el.setAttribute('data-state', 'populated');
      }, function (e) {
        el.removeAttribute('aria-busy');
        el.innerHTML = '<div class="notice state" data-state="error" data-kind="error" role="alert"><span>Could not load ' + esc(label) + ': <code>' + esc(e.message) + '</code></span><button type="button" class="cta ghost" data-retry>Retry</button></div>';
        $('[data-retry]', el).addEventListener('click', run);
      });
    }
    run();
  }
  var manifest = function () { return fetchText('guide/data/manifest.json').then(JSON.parse); };
  function badge(x) { return x === 'block' ? '<span class="badge block">must block</span>' : '<span class="badge">must pass</span>'; }
  function lnk(path, line) { return '<code>' + esc(path) + (line ? ':' + line : '') + '</code>'; }

  function chrome() {
    var btn = $('.menu-btn'), nav = $('#nav');
    if (btn && nav) btn.addEventListener('click', function () { var o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', String(o)); btn.textContent = o ? 'Close' : 'Menu'; });
    $$('[data-tb]').forEach(function (el) { var d = el.dataset; el.innerHTML = Guide.svg('titleblock', { dwg: d.tb, rev: d.rev || 'A', scale: d.scale || 'NTS', status: d.status || 'LIVE', w: 420 }); });
  }

  /* ---------- index ---------- */
  function heroFloor(m) {
    var steps = m.gates.length, blocks = m.gates.filter(function (g) { return g.expects === 'block'; }).length;
    var tags = m.gates.map(function (g) { return g.tag; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
    var signed = m.bundles.filter(function (b) { return b.signed; }).length;
    var rows = [
      [{ variant: 'container', tag: '01', name: 'Incident bundles (' + m.bundles.length + ')', href: '#bundles' },
       { variant: 'sheets', tag: '02', name: 'Controller outputs (' + m.outputs.length + ')', href: '#gates' },
       { variant: 'gate', tag: '03', name: 'Policy gate steps (' + steps + ')', focus: true, href: '#gates' }],
      [{ variant: 'flask', tag: '04', name: 'Operating envelopes (' + m.envelopes.length + ')', href: 'scenario.html?g=3' },
       { ghost: true, tag: '05', name: 'CI verdicts — not wired' }]
    ];
    var leaders = [
      { n: '01', label: 'Gate steps in CI', value: steps + ' steps, ' + blocks + ' must block', x: 30, y: 20, z: 44, dx: 70, dy: -80, len: 14 },
      { n: '02', label: 'Action tag', value: tags.join(', '), x: 60, y: 30, z: 50, dx: 80, dy: -34, len: 14 },
      { n: '03', label: 'Signed bundles', value: signed + ' of ' + m.bundles.length + ' carry MANIFEST.sig', x: 72, y: 54, z: 14, dx: 90, dy: 30, len: 14 }
    ];
    return Guide.floor({ cols: 3, G: 110, rows: rows, leaders: leaders, padTop: 100, extraR: 330,
      alt: 'Scale model of this repo: bundles, outputs and envelopes feed the policy gate (in focus, rust). A dashed ghost marks CI verdicts, which are not wired.' });
  }
  function heroLegend(m) {
    var steps = m.gates.length, blocks = m.gates.filter(function (g) { return g.expects === 'block'; }).length, signed = m.bundles.filter(function (b) { return b.signed; }).length;
    var items = [['01', 'Incident bundles', m.bundles.length + ' archives, ' + signed + ' with MANIFEST.sig', '#bundles'], ['02', 'Controller outputs', m.outputs.length + ' JSONL files', '#gates'],
      ['03', 'Policy gate steps', steps + ' steps, ' + blocks + ' must block', '#gates', 1], ['04', 'Operating envelopes', m.envelopes.length + ' JSON files', 'scenario.html?g=3'], ['05', 'CI verdicts', null]];
    return items.map(function (i) { return '<li>' + (i[3] ? '<a href="' + i[3] + '"' + (i[4] ? ' class="focus"' : '') + '>' : '<span style="display:flex;gap:10px;padding:4px 0">') + '<span class="tg">' + i[0] + '</span><span><span class="nm">' + i[1] + '</span><span class="tm">' + (i[2] ? esc(i[2]) : GHOST) + '</span></span>' + (i[3] ? '</a>' : '</span>') + '</li>'; }).join('');
  }
  function gateRows(m) {
    return '<div class="tbl-wrap"><table><thead><tr><th>#</th><th>Job / step</th><th>Expects</th><th>Bundle</th><th>Candidate</th><th>Files</th><th>CI result</th></tr></thead><tbody>' +
      m.gates.map(function (g) {
        var miss = Object.keys(g.refs).filter(function (k) { return !g.refs[k].exists; });
        return '<tr><td class="n" data-h="#">' + g.n + '</td><td data-h="Job / step"><a href="scenario.html?g=' + g.n + '">' + esc(g.job) + '</a><br><span class="cap">' + esc(g.step || '') + '</span></td><td data-h="Expects">' + badge(g.expects) + '</td><td class="path" data-h="Bundle">' + esc((g.refs.bundle || {}).path || '—') + '</td><td class="path" data-h="Candidate">' + esc((g.refs['candidate-outputs'] || {}).path || '—') +
          '</td><td data-h="Files">' + (miss.length ? '<span class="missing">' + miss.length + ' missing</span>' : 'all present') + '</td><td data-h="CI result">' + GHOST + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function bundleRows(m) {
    return '<div class="tbl-wrap"><table><thead><tr><th>Bundle</th><th>Bytes</th><th>Members</th><th>Signature file</th></tr></thead><tbody>' +
      m.bundles.map(function (b) {
        return '<tr><td class="path" data-h="Bundle">' + esc(b.path) + '</td><td class="n" data-h="Bytes">' + b.bytes.toLocaleString('en-US') + '</td><td class="path" data-h="Members">' + b.members.map(function (x) { return esc(x.name); }).join('<br>') + '</td><td data-h="Signature file">' + (b.signed ? 'MANIFEST.sig present' : '<span class="missing">none in archive</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="cap" style="margin-top:12px">Signature presence is read from the archive listing. Whether a signature verifies is decided by the gate in CI: ' + GHOST + '</p>';
  }
  function indexPage() {
    panel($('#floor'), 'the repo manifest', manifest, function (m) { return !m.gates.length; }, function (m, el) { el.innerHTML = heroFloor(m); $('#floor-legend').innerHTML = heroLegend(m); });
    panel($('#gates-body'), 'gate steps', manifest, function (m) { return !m.gates.length; }, function (m, el) { el.innerHTML = gateRows(m); });
    panel($('#bundles-body'), 'incident bundles', manifest, function (m) { return !m.bundles.length; }, function (m, el) { el.innerHTML = bundleRows(m); });
  }

  /* ---------- scenario ---------- */
  function fieldsOf(rows) { var f = {}; rows.forEach(function (r) { Object.keys(r).forEach(function (k) { if (k !== 'step_index' && typeof r[k] === 'number') f[k] = 1; }); }); return Object.keys(f); }
  function plot(base, cand, field, W) {
    W = Math.max(280, Math.min(1000, W || 640)); var H = 220, L = 56, R = 16, T = 16, B = 40, all = base.concat(cand).map(function (r) { return r[field]; }).filter(function (v) { return typeof v === 'number'; });
    var lo = Math.min.apply(null, all.concat([0])), hi = Math.max.apply(null, all.concat([0])); if (hi === lo) { hi += 1; lo -= 1; }
    var n = Math.max(base.length, cand.length), x = function (i) { return L + (n > 1 ? i / (n - 1) : 0) * (W - L - R); }, y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    var line = function (rows) { return rows.map(function (r, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(r[field]).toFixed(1); }).join(''); };
    var t = function (X, Y, s, a, c) { return '<text x="' + X + '" y="' + Y + '" font-family="JetBrains Mono, monospace" font-size="13" fill="' + (c || '#54493f') + '" text-anchor="' + (a || 'start') + '">' + esc(s) + '</text>'; };
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(field) + ' per step: baseline in ink, candidate in rust">' +
      '<path d="M' + L + ' ' + y(0).toFixed(1) + 'H' + (W - R) + '" stroke="#dccfba" stroke-width="1"/>' +
      '<path d="M' + L + ' ' + T + 'V' + (H - B) + 'H' + (W - R) + '" fill="none" stroke="#211a16" stroke-width="1"/>' +
      t(L - 8, T + 10, hi.toFixed(2), 'end') + t(L - 8, H - B, lo.toFixed(2), 'end') + t(L, H - 12, 'step 0') + t(W - R, H - 12, 'step ' + (n - 1), 'end') +
      '<path d="' + line(base) + '" fill="none" stroke="#211a16" stroke-width="2"/>' +
      '<path d="' + line(cand) + '" fill="none" stroke="#9b4019" stroke-width="2" stroke-dasharray="6 4"/></svg>';
  }
  function diffRows(a, b) {
    var keys = Object.keys(a).concat(Object.keys(b)).filter(function (k, i, s) { return s.indexOf(k) === i; });
    return keys.map(function (k) { var ch = JSON.stringify(a[k]) !== JSON.stringify(b[k]); return '<tr' + (ch ? ' class="sel"' : '') + '><td class="path" data-h="Field">' + esc(k) + '</td><td class="path" data-h="Old">' + esc(JSON.stringify(a[k])) + '</td><td class="path" data-h="New">' + esc(JSON.stringify(b[k])) + '</td><td data-h="Δ" style="white-space:nowrap">' + (ch ? '<strong>changed</strong>' : 'same') + '</td></tr>'; }).join('');
  }
  function scenarioPage() {
    var n = +(new URLSearchParams(location.search).get('g') || 1);
    panel($('#sc-head'), 'gate step ' + n, manifest, function (m) { return !m.gates.some(function (g) { return g.n === n; }); }, function (m, el) {
      var g = m.gates.filter(function (x) { return x.n === n; })[0];
      document.title = 'Gate ' + n + ' · ' + g.job + ' · Guide';
      el.innerHTML = '<p class="eyebrow">Gate step ' + g.n + ' of ' + m.gates.length + '</p><h1>' + esc(g.job) + ' <em>' + (g.expects === 'block' ? 'must block' : 'must pass') + '</em></h1><p class="lead">' + esc(g.step || '') + '</p>' +
        '<dl class="kv" style="margin-top:24px"><dt>Declared in</dt><dd>' + lnk(g.workflow, g.stepLine) + '</dd><dt>Action tag</dt><dd>' + esc(g.tag) + ' ' + lnk(g.workflow, g.actionLine) + '</dd>' +
        Object.keys(g.refs).map(function (k) { var r = g.refs[k]; return '<dt>' + esc(k) + '</dt><dd>' + lnk(r.path) + (r.exists ? '' : ' <span class="missing">not in repo</span>') + '</dd>'; }).join('') +
        '<dt>CI result</dt><dd>' + GHOST + '</dd></dl>' +
        '<nav aria-label="Other gate steps" style="margin-top:20px">' + (n > 1 ? '<a href="scenario.html?g=' + (n - 1) + '">← step ' + (n - 1) + '</a> · ' : '') + (n < m.gates.length ? '<a href="scenario.html?g=' + (n + 1) + '">step ' + (n + 1) + ' →</a>' : '') + '</nav>';
      var bp = g.refs['baseline-outputs'], cp = g.refs['candidate-outputs'];
      panel($('#sc-plot'), 'controller outputs', function () { return Promise.all([fetchText(bp.path), fetchText(cp.path)]).then(function (r) { return [parseJsonl(r[0]), parseJsonl(r[1])]; }); },
        function (d) { return !d[0].length && !d[1].length; }, function (d, el2) {
          var base = d[0], cand = d[1], fields = fieldsOf(base.concat(cand));
          el2.innerHTML = fields.map(function (f) {
            var diffs = base.map(function (r, i) { return cand[i] ? Math.abs((cand[i][f] || 0) - (r[f] || 0)) : null; }).filter(function (v) { return v !== null; });
            var first = diffs.findIndex(function (v) { return v > 1e-12; }), maxd = Math.max.apply(null, diffs.concat([0]));
            return '<figure class="card" style="margin:0 0 24px"><div class="plot">' + plot(base, cand, f) + '</div><figcaption class="cap">FIG. ' + (fields.indexOf(f) + 2) + ' — <code>' + esc(f) + '</code> per step, ' + base.length + ' baseline vs ' + cand.length + ' candidate rows. Rust (dashed): candidate. Largest step gap ' + maxd.toFixed(3) + (first >= 0 ? ', first divergence at step ' + first : ', no divergence') + '. Computed in the browser from the two files, not the gate’s verdict.</figcaption></figure>';
          }).join('');
        });
      var oe = g.refs['old-envelope'], ne = g.refs['new-envelope'];
      panel($('#sc-env'), 'operating envelopes', function () { if (!oe || !ne) return Promise.resolve(null); return Promise.all([fetchText(oe.path), fetchText(ne.path)]).then(function (r) { return [JSON.parse(r[0]), JSON.parse(r[1])]; }); },
        function (d) { return !d; }, function (d, el3) {
          el3.innerHTML = '<div class="tbl-wrap"><table><thead><tr><th>Field</th><th>' + esc(oe.path) + '</th><th>' + esc(ne.path) + '</th><th>Δ</th></tr></thead><tbody>' + diffRows(d[0], d[1]) + '</tbody></table></div><p class="cap" style="margin-top:12px">Whether a change blocks promotion is the gate’s call in CI: ' + GHOST + '</p>';
        });
    });
  }

  /* ---------- evidence ---------- */
  function evidencePage() {
    panel($('#ev-live'), 'live checks', function () { return Promise.all([manifest(), fetchText('README.md')]); }, function () { return false; }, function (d, el) {
      var m = d[0], readme = d[1], claim = (readme.match(/gpai-policy-gate@(\S+)/) || [])[1] || '—';
      var tags = m.gates.map(function (g) { return g.tag; }).filter(function (t, i, a) { return a.indexOf(t) === i; });
      var listed = (readme.match(/^\d+\. \*\*`/gm) || []).length;
      var missing = []; m.gates.forEach(function (g) { Object.keys(g.refs).forEach(function (k) { if (!g.refs[k].exists) missing.push({ g: g, r: g.refs[k] }); }); });
      el.innerHTML = '<div class="tbl-wrap"><table><thead><tr><th>Check</th><th>README says</th><th>Code says</th><th>Now</th></tr></thead><tbody>' +
        '<tr><td>Action tag</td><td>' + esc(claim) + '</td><td>' + esc(tags.join(', ')) + '</td><td>' + (tags.length === 1 && tags[0] === claim ? 'matches' : '<span class="missing">differs</span>') + '</td></tr>' +
        '<tr><td>Gate steps</td><td class="n">' + listed + ' listed</td><td class="n">' + m.gates.length + '</td><td>' + (/more gate steps|all gate steps|policy-gate\.yml`? also/i.test(readme) || listed === m.gates.length ? 'documented' : '<span class="missing">under-listed</span>') + '</td></tr>' +
        '<tr><td>Referenced files present</td><td>—</td><td class="n">' + missing.length + ' missing</td><td>' + (missing.length ? missing.map(function (x) { return lnk(x.r.path) + ' ← ' + lnk(x.g.workflow, x.r.line); }).join('<br>') : 'all present') + '</td></tr>' +
        '</tbody></table></div>';
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    chrome();
    var p = document.body.dataset.page;
    if (p === 'index') indexPage(); else if (p === 'scenario') scenarioPage(); else if (p === 'evidence') evidencePage();
  });
})();
