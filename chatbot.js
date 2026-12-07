/* GTA Driving Academy — Site Assistant v2
   Self-contained (no external API, no tracking). Injects its own styles + markup.
   Features: typo-tolerant intent matching, per-service answers with prices,
   conversational memory, "Help me choose" and "Book a lesson" guided flows with
   WhatsApp hand-off, open/closed hours (Toronto time), session history,
   keyboard + screen-reader support, dark-mode aware. */
(function () {
  'use strict';
  if (window.__gdaChatLoaded) return;
  window.__gdaChatLoaded = true;

  /* ───────────── Business facts (single source of truth) ───────────── */
  var BIZ = {
    name: 'GTA Driving Academy',
    phone: '+1 (416) 939-0201',
    tel: '+14169390201',
    wa: '14169390201',
    email: 'gtadrivingacademy@gmail.com',
    tz: 'America/Toronto',
    // 0 = Sunday … 6 = Saturday → [openHour, closeHour] (24h)
    hours: { 0: [9, 17], 1: [8, 19], 2: [8, 19], 3: [8, 19], 4: [8, 19], 5: [8, 19], 6: [8, 18] },
    areas: 'Toronto, Scarborough, North York, Etobicoke, Mississauga, Brampton, Vaughan, Richmond Hill, Markham, Oakville, Burlington, Hamilton, Pickering and Ajax'
  };

  var SERVICES = {
    g1: {
      name: 'G1 Test Coaching', short: '$45 / hour',
      html: 'Free online G1 prep (study guide based on the official MTO handbook, 20+ mock tests, video walkthroughs) plus an optional <strong>1-on-1 coaching session for $45</strong>.',
      link: 'services.html', aliases: ['g1', 'g 1', 'written test', 'knowledge test', 'learner', 'permit', 'study guide']
    },
    g2: {
      name: 'G2 In-Car Lessons', short: '$55 single · $260 / 5 · $500 / 10 · $900 / 20',
      html: 'One-on-one in-car lessons with a certified, background-checked instructor in a dual-brake vehicle, pickup and drop-off included. <strong>$55</strong> single, <strong>$260</strong> for 5, <strong>$500</strong> for 10 (most popular) or <strong>$900</strong> for 20 (best value, $45/lesson).',
      link: 'pricing.html', aliases: ['g2', 'g 2', 'in car', 'incar', 'road lesson', 'driving lesson', 'single lesson']
    },
    mock: {
      name: 'Mock Road Test', short: '$55 / hour',
      html: 'An examiner-style practice road test (1 hour) so you know exactly what to fix before the real thing — <strong>$55</strong>.',
      link: 'booking.html', aliases: ['mock', 'practice test', 'practice road', 'test practice', 'mock test', 'mock exam']
    },
    fullg: {
      name: 'Full G Highway Training', short: '$185 session · $510 / 3 sessions',
      html: 'Highway-focused training (400-series merging, passing, lane changes, exits) on local Full G test routes. <strong>$185</strong> per 1.5-hour session or <strong>$510</strong> for a 3-session pack.',
      link: 'services.html', aliases: ['full g', 'g full', 'highway', 'freeway', '400 series', '401', '404', 'qew', 'merging']
    },
    refresher: {
      name: 'Refresher Lessons', short: '$55 / hour · $395 / 5-pack',
      html: 'Patient, judgment-free lessons for adults, seniors, newcomers to Ontario, or anyone rebuilding confidence after a break or accident. <strong>$55/hour</strong> or a <strong>5-pack for $395</strong>, with a plan built around your current level.',
      link: 'services.html', aliases: ['refresher', 'nervous', 'anxious', 'rusty', 'senior', 'newcomer', 'new to ontario', 'new to canada', 'havent driven', 'not driven', 'scared', 'afraid', 'after accident']
    },
    winter: {
      name: 'Winter Driving Clinic', short: '$120 group · $185 private',
      html: 'Skid recovery, black-ice and low-visibility training. <strong>Group clinic $120</strong> (3 hours, max 4 students) or <strong>private 1-on-1 $185</strong> (2 hours). Runs November through March — spots are limited.',
      link: 'services.html', aliases: ['winter', 'snow', 'black ice', 'skid', 'whiteout', 'icy']
    },
    bde: {
      name: 'BDE-style Program (approval in process)', short: 'Contact us for status, schedule & pricing',
      html: 'Our BDE-style program is <strong>20 hours of classroom + 10 hours in-car</strong>, but it is <strong>not yet approved by the Ministry of Transportation (MTO) — approval is in process</strong>. Until it is approved, it cannot shorten the G2 waiting period or qualify for an approved-course insurance discount. Contact us for the current status, schedule and pricing.',
      link: 'contact.html', aliases: ['bde', 'beginner driver', 'driver education', 'classroom', 'teen course']
    }
  };

  /* ───────────── Tiny helpers ───────────── */
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function norm(s) {
    return String(s).toLowerCase().replace(/[\u2018\u2019'`]/g, '').replace(/[^a-z0-9$]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function stem(w) { return w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var prev = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }
  function hasPhrase(text, phrase) { return (' ' + text + ' ').indexOf(' ' + phrase + ' ') !== -1; }
  function waLink(msg) { return 'https://wa.me/' + BIZ.wa + '?text=' + encodeURIComponent(msg); }

  function torontoNow() {
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: BIZ.tz, weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
      var map = {}; parts.forEach(function (p) { map[p.type] = p.value; });
      var days = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      return { day: days[map.weekday], hour: (parseInt(map.hour, 10) % 24) + parseInt(map.minute, 10) / 60 };
    } catch (e) { var d = new Date(); return { day: d.getDay(), hour: d.getHours() + d.getMinutes() / 60 }; }
  }
  function fmtHour(h) { var ap = h >= 12 ? 'PM' : 'AM'; var x = h % 12 || 12; return x + ' ' + ap; }
  var DAYNAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function status() {
    var n = torontoNow(), h = BIZ.hours[n.day];
    if (n.hour >= h[0] && n.hour < h[1]) return { open: true, text: 'Open now · closes ' + fmtHour(h[1]) };
    if (n.hour < h[0]) return { open: false, text: 'Closed · opens today ' + fmtHour(h[0]) };
    var nd = (n.day + 1) % 7;
    return { open: false, text: 'Closed · opens ' + DAYNAMES[nd] + ' ' + fmtHour(BIZ.hours[nd][0]) };
  }

  /* ───────────── Styles ───────────── */
  var NAVY = '#0B1F3A', ORANGE = '#F07E1D';
  var css = [
    '#gda-chat-bubble{position:fixed;bottom:22px;right:22px;width:64px;height:64px;border-radius:50%;background:' + NAVY + ';border:3px solid #fff;box-shadow:0 8px 24px rgba(11,31,58,.38);cursor:pointer;z-index:9999;display:flex;align-items:center;justify-content:center;padding:0;transition:transform .2s ease,box-shadow .2s ease}',
    '#gda-chat-bubble:hover{transform:scale(1.07);box-shadow:0 10px 28px rgba(11,31,58,.5)}',
    '#gda-chat-bubble:focus-visible,#gda-chat-window button:focus-visible,#gda-chat-window input:focus-visible,#gda-chat-window a:focus-visible{outline:3px solid ' + ORANGE + ';outline-offset:2px}',
    '#gda-chat-bubble img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}',
    '#gda-chat-bubble .gda-pulse-ring{position:absolute;inset:-3px;border-radius:50%;border:2px solid ' + ORANGE + ';animation:gda-pulse 2.4s ease-out infinite;pointer-events:none}',
    '#gda-chat-bubble.gda-seen .gda-pulse-ring,#gda-chat-bubble.gda-seen .gda-dot{display:none}',
    '#gda-chat-bubble .gda-dot{position:absolute;top:0;right:0;width:15px;height:15px;background:' + ORANGE + ';border-radius:50%;border:2px solid #fff}',
    '@keyframes gda-pulse{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.5);opacity:0}}',
    '#gda-preview-bubble{position:fixed;bottom:96px;right:22px;max-width:250px;background:#fff;border-radius:14px;border-bottom-right-radius:3px;box-shadow:0 8px 28px rgba(0,0,0,.22);padding:13px 16px;z-index:9998;font:500 .86rem/1.4 Inter,Poppins,Arial,sans-serif;color:#1A2333;display:none;cursor:pointer;animation:gda-in .4s ease}',
    '#gda-preview-bubble.gda-show{display:block}',
    '#gda-preview-close{position:absolute;top:-9px;right:-9px;width:24px;height:24px;background:' + NAVY + ';color:#fff;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:14px;cursor:pointer;line-height:1}',
    '@keyframes gda-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}',
    '#gda-chat-window{position:fixed;bottom:98px;right:22px;width:384px;max-width:calc(100vw - 20px);height:min(620px,calc(100vh - 124px));background:#FCFBF8;border-radius:18px;box-shadow:0 18px 56px rgba(8,23,41,.35);display:none;flex-direction:column;overflow:hidden;z-index:9999;font-family:Inter,Poppins,Arial,sans-serif;border:1px solid rgba(11,31,58,.08)}',
    '#gda-chat-window.gda-open{display:flex;animation:gda-in .25s ease}',
    '#gda-chat-header{background:linear-gradient(135deg,' + NAVY + ',#14355e);color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.gda-hl{display:flex;align-items:center;gap:11px;min-width:0}',
    '#gda-chat-avatar{width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.3);flex-shrink:0}',
    '.gda-title{font-weight:700;font-size:.98rem;line-height:1.2}',
    '.gda-sub{font-size:.74rem;color:rgba(255,255,255,.78);margin-top:3px;display:flex;align-items:center;gap:6px}',
    '.gda-status-dot{width:8px;height:8px;border-radius:50%;background:#9aa7b8;flex-shrink:0}',
    '.gda-status-dot.on{background:#3ddc84;box-shadow:0 0 0 3px rgba(61,220,132,.25)}',
    '.gda-hbtns{display:flex;gap:2px;flex-shrink:0}',
    '.gda-ib{background:none;border:none;color:#fff;width:34px;height:34px;border-radius:8px;cursor:pointer;display:flex;align-items:center;justify-content:center;opacity:.85}',
    '.gda-ib:hover{opacity:1;background:rgba(255,255,255,.14)}',
    '.gda-ib svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '#gda-chat-messages{position:relative;flex:1;overflow-y:auto;padding:16px 14px 6px;display:flex;flex-direction:column;gap:10px;background:#FCFBF8;scroll-behavior:smooth}',
    '.gda-msg{max-width:88%;padding:10px 13px;border-radius:14px;font-size:.88rem;line-height:1.5;animation:gda-in .22s ease;word-wrap:break-word;overflow-wrap:anywhere}',
    '.gda-msg.bot{background:#fff;border:1px solid #E3DED2;color:#1A2333;align-self:flex-start;border-bottom-left-radius:4px}',
    '.gda-msg.user{background:' + ORANGE + ';color:#fff;align-self:flex-end;border-bottom-right-radius:4px}',
    '.gda-msg a{font-weight:700;color:#C85F08;text-decoration:underline}',
    '.gda-msg a.gda-btn{text-decoration:none}',
    '.gda-msg strong{font-weight:700}',
    '.gda-msg ul{margin:6px 0 0 18px;padding:0}.gda-msg li{margin:2px 0}',
    '.gda-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:.8rem}',
    '.gda-table td{padding:6px 4px;border-bottom:1px solid #EEE9DD;vertical-align:top}',
    '.gda-table tr:last-child td{border-bottom:none}',
    '.gda-table td:last-child{text-align:right;font-weight:700;white-space:nowrap;color:' + NAVY + '}',
    '.gda-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}',
    '.gda-btn{display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:999px;font-size:.78rem;font-weight:700;text-decoration:none!important;cursor:pointer;border:none;font-family:inherit}',
    '.gda-btn.pri{background:' + ORANGE + ';color:#fff!important}.gda-btn.pri:hover{background:#d96e10}',
    '.gda-btn.wa{background:#1fa855;color:#fff!important}.gda-btn.wa:hover{background:#188f48}',
    '.gda-btn.sec{background:#EFF3F8;color:' + NAVY + '!important;border:1px solid #cfd8e3}.gda-btn.sec:hover{background:#e2e9f2}',
    '.gda-btn svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.gda-typing{display:flex;gap:4px;padding:13px 14px}',
    '.gda-typing i{width:7px;height:7px;border-radius:50%;background:#9aa7b8;animation:gda-bounce 1.1s infinite ease-in-out}',
    '.gda-typing i:nth-child(2){animation-delay:.15s}.gda-typing i:nth-child(3){animation-delay:.3s}',
    '@keyframes gda-bounce{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-5px);opacity:1}}',
    '#gda-quick-replies{display:flex;flex-wrap:wrap;gap:6px;padding:8px 14px 10px;background:#FCFBF8;min-height:8px}',
    '.gda-chip{background:#fff;border:1px solid ' + NAVY + ';color:' + NAVY + ';font:600 .76rem Inter,Poppins,Arial,sans-serif;padding:7px 12px;border-radius:999px;cursor:pointer;transition:background .15s,color .15s}',
    '.gda-chip:hover{background:' + NAVY + ';color:#fff}',
    '#gda-chat-input-row{display:flex;gap:8px;padding:11px 12px;border-top:1px solid #E3DED2;background:#fff;align-items:center;margin:0}',
    '#gda-chat-input{flex:1;min-width:0;border:1px solid #D9D3C5;border-radius:22px;padding:11px 15px;font-size:.9rem;outline:none;font-family:inherit;background:#fff;color:#1A2333}',
    '#gda-chat-input:focus{border-color:' + ORANGE + '}',
    '#gda-chat-send{background:' + ORANGE + ';color:#fff;border:none;border-radius:50%;width:40px;height:40px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center}',
    '#gda-chat-send:hover{background:#d96e10}#gda-chat-send svg{width:18px;height:18px;fill:#fff}',
    '.gda-foot{font-size:.66rem;color:#8a93a1;text-align:center;padding:0 0 8px;background:#fff}',
    /* dark mode (site toggles body.dark-mode) */
    'body.dark-mode #gda-chat-window,body.dark-mode #gda-chat-messages,body.dark-mode #gda-quick-replies{background:#0f172a}',
    'body.dark-mode #gda-chat-window{border-color:#1e293b}',
    'body.dark-mode .gda-msg.bot{background:#1e293b;border-color:#334155;color:#e2e8f0}',
    'body.dark-mode .gda-msg a{color:#ffb061}',
    'body.dark-mode .gda-table td{border-color:#334155}body.dark-mode .gda-table td:last-child{color:#93c5fd}',
    'body.dark-mode .gda-chip{background:#1e293b;color:#e2e8f0;border-color:#475569}body.dark-mode .gda-chip:hover{background:' + ORANGE + ';border-color:' + ORANGE + '}',
    'body.dark-mode #gda-chat-input-row,body.dark-mode .gda-foot{background:#111c33;border-color:#334155}',
    'body.dark-mode #gda-chat-input{background:#1e293b;color:#e2e8f0;border-color:#475569}',
    'body.dark-mode .gda-btn.sec{background:#1e293b;color:#e2e8f0!important;border-color:#475569}',
    'body.dark-mode #gda-preview-bubble{background:#1e293b;color:#e2e8f0}',
    /* phones: near full-screen sheet */
    '@media(max-width:520px){#gda-chat-window{right:8px;left:8px;width:auto;max-width:none;bottom:8px;height:calc(100vh - 16px);height:calc(100dvh - 16px);border-radius:16px}#gda-chat-bubble{right:16px;bottom:16px}#gda-preview-bubble{right:16px;bottom:90px}.gda-msg{max-width:92%}#gda-chat-input{font-size:16px}}',
    '@media(prefers-reduced-motion:reduce){.gda-msg,#gda-chat-window.gda-open,#gda-preview-bubble{animation:none}.gda-pulse-ring{animation:none!important}#gda-chat-messages{scroll-behavior:auto}}',
    '@media print{#gda-chat-bubble,#gda-chat-window,#gda-preview-bubble{display:none!important}}'
  ].join('\n');
  var styleTag = document.createElement('style'); styleTag.textContent = css; document.head.appendChild(styleTag);

  /* ───────────── Markup ───────────── */
  var ICON = {
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.6-5.4A8.4 8.4 0 1 1 21 11.5z"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
  };

  var bubble = document.createElement('button');
  bubble.id = 'gda-chat-bubble'; bubble.type = 'button';
  bubble.setAttribute('aria-label', 'Open chat with ' + BIZ.name);
  bubble.setAttribute('aria-expanded', 'false'); bubble.setAttribute('aria-controls', 'gda-chat-window');
  bubble.innerHTML = '<span class="gda-pulse-ring"></span><img src="images/headshots/chat-avatar.jpg" alt="" width="64" height="64"><span class="gda-dot"></span>';
  document.body.appendChild(bubble);

  var preview = document.createElement('div');
  preview.id = 'gda-preview-bubble';
  preview.innerHTML = '<span id="gda-preview-close" role="button" aria-label="Dismiss">&times;</span>👋 Questions about lessons or pricing? Ask me — I can also help you pick the right package.';
  document.body.appendChild(preview);

  var win = document.createElement('div');
  win.id = 'gda-chat-window'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', BIZ.name + ' assistant');
  win.innerHTML =
    '<div id="gda-chat-header">' +
      '<div class="gda-hl"><img id="gda-chat-avatar" src="images/headshots/chat-avatar.jpg" alt=""><div><div class="gda-title">' + BIZ.name + '</div><div class="gda-sub"><span class="gda-status-dot" id="gda-sdot"></span><span id="gda-stext"></span></div></div></div>' +
      '<div class="gda-hbtns"><button type="button" class="gda-ib" id="gda-chat-reset" aria-label="Start a new conversation" title="New conversation">' + ICON.reset + '</button><button type="button" class="gda-ib" id="gda-chat-close" aria-label="Close chat">' + ICON.close + '</button></div>' +
    '</div>' +
    '<div id="gda-chat-messages" role="log" aria-live="polite" aria-relevant="additions"></div>' +
    '<div id="gda-quick-replies"></div>' +
    '<form id="gda-chat-input-row" autocomplete="off"><input id="gda-chat-input" type="text" maxlength="400" placeholder="Ask about lessons, pricing, booking…" aria-label="Type your message"><button id="gda-chat-send" type="submit" aria-label="Send message">' + ICON.send + '</button></form>' +
    '<div class="gda-foot">Automated assistant · Ministry (MTO) approval in process · call ' + BIZ.phone + '</div>';
  document.body.appendChild(win);

  var messagesEl = document.getElementById('gda-chat-messages');
  var chipsEl = document.getElementById('gda-quick-replies');
  var inputEl = document.getElementById('gda-chat-input');

  /* ───────────── State + persistence ───────────── */
  var STORE = 'gdaChatV2';
  var state = { msgs: [], ctx: { service: null, topic: null }, flow: null, chips: [], opened: false };
  function save() { try { state.msgs = state.msgs.slice(-40); sessionStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function load() {
    try { var s = JSON.parse(sessionStorage.getItem(STORE) || 'null'); if (s && s.msgs) state = s; } catch (e) {}
  }

  function scrollDown() { messagesEl.scrollTop = messagesEl.scrollHeight; }
  function renderMsg(html, sender) {
    var el = document.createElement('div'); el.className = 'gda-msg ' + sender; el.innerHTML = html;
    messagesEl.appendChild(el);
    // long answers: show the start of the message, not the end
    if (sender === 'bot' && el.offsetHeight > messagesEl.clientHeight * 0.7) messagesEl.scrollTop = Math.max(0, el.offsetTop - 10);
    else scrollDown();
    return el;
  }
  function addMsg(html, sender) {
    renderMsg(html, sender);
    state.msgs.push({ h: html, s: sender }); save();
  }
  function setChips(list) {
    state.chips = list || []; chipsEl.innerHTML = '';
    state.chips.forEach(function (label) {
      var c = document.createElement('button'); c.type = 'button'; c.className = 'gda-chip'; c.textContent = label;
      c.addEventListener('click', function () { handleUser(label); });
      chipsEl.appendChild(c);
    });
    save();
  }

  /* ───────────── Rich-content builders ───────────── */
  function btn(label, href, kind, ext) {
    return '<a class="gda-btn ' + kind + '" href="' + href + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + label + '</a>';
  }
  function acts() { return '<div class="gda-acts">' + Array.prototype.join.call(arguments, '') + '</div>'; }
  function waBtn(msg, label) { return btn(ICON.wa + ' ' + (label || 'WhatsApp us'), waLink(msg || 'Hi, I have a question about driving lessons.'), 'wa', true); }
  function callBtn() { return btn(ICON.phone + ' Call', 'tel:' + BIZ.tel, 'sec'); }
  function bookBtn(label) { return btn(label || 'Book a lesson', 'booking.html', 'pri'); }
  function table(rows) { return '<table class="gda-table">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') + '</table>'; }

  var PRICE_TABLE = table([
    ['G1 coaching session', '$45'], ['G2 single lesson (1 hr)', '$55'], ['G2 5-lesson pack', '$260'], ['G2 10-lesson pack ⭐', '$500'], ['G2 20-lesson pack', '$900'],
    ['Mock road test', '$55'], ['Full G highway (1.5 hr)', '$185'], ['Refresher lesson', '$55'], ['Winter clinic (group)', '$120'], ['BDE program', 'Contact us']
  ]);

  /* ───────────── Service detection ───────────── */
  function detectService(t) {
    var best = null, bestLen = 0;
    Object.keys(SERVICES).forEach(function (id) {
      SERVICES[id].aliases.forEach(function (a) {
        var an = norm(a);
        if (hasPhrase(t, an) && an.length > bestLen) { best = id; bestLen = an.length; }
      });
    });
    return best;
  }
  function serviceReply(id) {
    var s = SERVICES[id]; state.ctx.service = id;
    return {
      html: '<strong>' + s.name + '</strong><br>' + s.html + acts(id === 'bde' ? btn('Ask about BDE', 'contact.html', 'pri') : bookBtn(), btn('Full details', s.link, 'sec')),
      chips: ['Pricing', 'Help me choose', 'Discounts', 'Talk to a person']
    };
  }

  /* ───────────── Intents ───────────── */
  // kw: single words match tokens (typo-tolerant); phrases match as whole-word substrings.
  var INTENTS = [
    { id: 'greet', kw: ['hi', 'hello', 'hey', 'good morning', 'good afternoon', 'good evening', 'yo', 'sup'], max: 4,
      run: function () { return { html: 'Hi there! 👋 I can help with <strong>pricing, programs, booking, hours and areas</strong> — or help you choose the right lessons.', chips: ['Pricing', 'Help me choose', 'Book a lesson', 'Hours & areas'] }; } },
    { id: 'thanks', kw: ['thanks', 'thank you', 'thx', 'appreciate', 'cheers'], max: 4,
      run: function () { return { html: 'You\'re welcome! Anything else I can help with?', chips: ['Pricing', 'Book a lesson', 'Talk to a person'] }; } },
    { id: 'bye', kw: ['bye', 'goodbye', 'see you', 'cya', 'thats all', 'no thanks'], max: 4,
      run: function () { return { html: 'Thanks for stopping by — drive safe! 🚗 We\'re here whenever you need us.', chips: [] }; } },
    { id: 'human', kw: ['human', 'person', 'agent', 'someone', 'representative', 'speak to', 'talk to', 'call me', 'operator', 'real person', 'staff'],
      run: function () {
        var st = status();
        return { html: 'Happy to connect you with our team. ' + (st.open ? 'We\'re <strong>open now</strong> — calling is fastest.' : 'We\'re <strong>closed right now</strong> (' + esc(st.text.replace('Closed · ', '')) + '), but WhatsApp or email will be answered as soon as we\'re back.') +
          '<br><br>📞 <a href="tel:' + BIZ.tel + '">' + BIZ.phone + '</a><br>✉️ <a href="mailto:' + BIZ.email + '">' + BIZ.email + '</a>' + acts(waBtn(), callBtn(), btn('Contact page', 'contact.html', 'sec')), chips: ['Hours & areas', 'Pricing'] };
      } },
    { id: 'hours', kw: ['hours', 'open', 'close', 'closing', 'opening', 'when are you', 'sunday', 'saturday', 'holiday', 'weekend', 'evening', 'evenings'],
      run: function () {
        var st = status();
        return { html: (st.open ? '🟢 We\'re <strong>open now</strong>.' : '🔴 We\'re <strong>closed right now</strong>.') + ' ' + esc(st.text.replace(/^(Open now|Closed) · /, '')) + '.' +
          table([['Mon – Fri', '8 AM – 7 PM'], ['Saturday', '8 AM – 6 PM'], ['Sunday', '9 AM – 5 PM'], ['Stat holidays', '10 AM – 3 PM']]) +
          '<div style="margin-top:6px">Lessons can be booked evenings &amp; weekends. All times Toronto time.</div>' + acts(bookBtn(), waBtn()), chips: ['Service areas', 'Pricing'] };
      } },
    { id: 'areas', kw: ['area', 'areas', 'where', 'location', 'locations', 'serve', 'service area', 'pickup', 'pick up', 'drop off', 'dropoff', 'come to me', 'my area', 'near me', 'city', 'cities', 'toronto', 'scarborough', 'markham', 'mississauga', 'brampton', 'vaughan', 'etobicoke', 'north york', 'oakville', 'hamilton', 'burlington', 'pickering', 'ajax', 'richmond hill', 'gta'],
      run: function () { return { html: 'We come to you! <strong>Pickup and drop-off is included</strong> at your home, school or workplace within our service area:<br>' + BIZ.areas + '.<br><br>Not sure you\'re covered? Tell us your address when booking and we\'ll confirm.' + acts(bookBtn(), waBtn('Hi, can you serve my area?')), chips: ['Hours', 'Pricing', 'Help me choose'] }; } },
    { id: 'price', kw: ['price', 'prices', 'pricing', 'cost', 'costs', 'how much', 'rate', 'rates', 'fee', 'fees', 'cheap', 'cheapest', 'afford', 'affordable', 'expensive', 'budget', 'charge', 'quote', 'per hour', 'hourly', '$'],
      run: function () { return { html: 'Here\'s our full price list — <strong>no hidden fees</strong>, pickup &amp; drop-off included on G2 and refresher lessons:' + PRICE_TABLE + acts(btn('Compare on Pricing page', 'pricing.html', 'sec'), bookBtn()), chips: ['Discounts', 'Help me choose', 'Payment options'] }; } },
    { id: 'packages', kw: ['package', 'packages', '5 lesson', '5 pack', '10 lesson', '10 pack', '20 lesson', '20 pack', 'bundle', 'best value', 'most popular', 'how many lessons', 'how many lesson'],
      run: function () {
        state.ctx.service = 'g2';
        return { html: 'G2 packages (more lessons = more savings):' + table([['5 lessons — $52 each', '$260'], ['10 lessons — $50 each ⭐ most popular', '$500'], ['20 lessons — $45 each, best value', '$900']]) +
          'Every package includes a certified instructor, dual-brake vehicle, pickup/drop-off and progress reports. Most new drivers do well with <strong>10 lessons</strong>; nervous beginners often choose 20.' + acts(bookBtn('Book a package'), btn('Compare packages', 'pricing.html', 'sec')), chips: ['Help me choose', 'Discounts'] };
      } },
    { id: 'discount', kw: ['discount', 'discounts', 'refer', 'referral', 'student id', 'student', 'family', 'promo', 'coupon', 'deal', 'save', 'saving', 'scholarship', 'low income', 'sibling'],
      run: function () { return { html: '💸 Ways to save:' + table([['Refer a friend (you both save)', '$10 off'], ['Family — two learners book together', '10% off'], ['Student ID (single lesson)', '$5 off'], ['Student ID (any package)', '$15 off']]) +
        'We also run a <strong>scholarship program</strong> with reduced-cost packages for families who need it — <a href="contact.html">contact us</a> to apply.' + acts(btn('See all discounts', 'pricing.html', 'sec'), bookBtn()), chips: ['Pricing', 'Payment options'] }; } },
    { id: 'payment', kw: ['pay', 'payment', 'payments', 'visa', 'mastercard', 'amex', 'etransfer', 'e transfer', 'interac', 'cash', 'paypal', 'credit card', 'debit', 'stripe', 'deposit'],
      run: function () { return { html: 'We accept <strong>Visa, Mastercard, Amex, Interac e-Transfer, cash and PayPal</strong>. Online payments are processed securely by Stripe — we never store your card details. Full payment for a package is due before its first lesson. <a href="pricing.html">Payment details</a>.', chips: ['Cancellation policy', 'Pricing', 'Book a lesson'] }; } },
    { id: 'cancel', kw: ['cancel', 'cancellation', 'reschedule', 'refund', 'refunds', 'no show', 'noshow', 'change my lesson', 'move my lesson', 'postpone'],
      run: function () { return { html: 'Our cancellation policy:' + table([['48+ hours notice', 'Free reschedule'], ['24–48 hours', '50% fee'], ['Under 24 hrs / no-show', 'Full fee'], ['We cancel', 'Free + $10 credit']]) +
        'Unused package lessons are refunded within 30 days of request. Please cancel by <strong>phone or WhatsApp</strong> so it\'s time-stamped right away.' + acts(waBtn('Hi, I need to reschedule my lesson.', 'Message us'), callBtn(), btn('Full policy', 'pricing.html', 'sec')), chips: ['Hours', 'Talk to a person'] }; } },
    { id: 'instructors', kw: ['instructor', 'instructors', 'teacher', 'teachers', 'who teaches', 'wais', 'bashari', 'fahim', 'yarzai', 'founder', 'founders', 'mandarin', 'language', 'languages', 'female instructor', 'male instructor', 'certified', 'background check', 'qualified'],
      run: function () { return { html: 'Our instructors <strong>Wais Bashari</strong> and <strong>Fahim Yarzai</strong> are the founders — both certified and background-checked, teaching G1, G2, Full G, highway, parking and defensive driving across the GTA. For language or instructor preferences, tell us when you book and we\'ll match you where possible.' + acts(btn('Meet the instructors', 'about.html', 'sec'), bookBtn()), chips: ['Our cars', 'Help me choose'] }; } },
    { id: 'vehicles', kw: ['car', 'cars', 'vehicle', 'vehicles', 'fleet', 'corolla', 'civic', 'rav4', 'automatic', 'manual', 'stick', 'dual brake', 'insurance', 'insured', 'own car', 'my car', 'use my car'],
      run: function () { return { html: 'Our fleet: <strong>Toyota Corolla (2022)</strong>, <strong>Honda Civic (2023)</strong> and <strong>Toyota RAV4 (2023)</strong> — all automatic, all with instructor-side dual brakes, regularly maintained and fully insured ($2M+ coverage). The RAV4 (AWD) is used for winter clinics.<br><br>Lessons are in our vehicles, so you don\'t need to bring a car.' + acts(btn('See the fleet', 'about.html', 'sec'), bookBtn()), chips: ['Pricing', 'First lesson'] }; } },
    { id: 'first', kw: ['first lesson', 'bring', 'what do i need', 'need to bring', 'prepare', 'preparation', 'wear', 'requirements', 'require', 'eligible', 'eligibility', 'licence', 'license', 'documents', 'what to expect', 'getting started', 'beginner'],
      run: function () { return { html: 'For your first lesson just bring your <strong>valid Ontario G1 licence (or higher)</strong>, comfortable clothes, closed-toe shoes and glasses/contacts if you need them. We handle the vehicle, insurance and lesson plan — and pick you up at your address.<br><br>Most students can start within <strong>3–5 business days</strong> (summer and back-to-school can take 1–2 weeks, so book early).' + acts(bookBtn('Book first lesson'), waBtn()), chips: ['Pricing', 'Help me choose'] }; } },
    { id: 'roadtest', kw: ['road test', 'roadtest', 'drivetest', 'drive test', 'test route', 'test routes', 'examiner', 'pass', 'passing', 'pass rate', 'fail', 'failed', 'g2 test', 'g test', 'test day', 'exam', 'ready for test', 'test prep', 'prepare for test'],
      run: function () { return { html: 'Our students pass at a <strong>96% rate</strong>. We practice on the actual local DriveTest routes and give a test-readiness check in our 5/10/20-lesson packages. For the best prep, add a <strong>$55 mock road test</strong> — an examiner-style run-through before the real thing. Failed once? We\'ll target exactly what the examiner flagged.' + acts(btn('Book a mock test', 'booking.html', 'pri'), btn('Packages', 'pricing.html', 'sec')), chips: ['Mock test', 'Highway / Full G', 'Pricing'] }; } },
    { id: 'howsoon', kw: ['how soon', 'how quickly', 'how long', 'wait', 'waiting', 'earliest', 'availability', 'available', 'next available', 'today', 'tomorrow', 'this week', 'asap', 'urgent', 'urgently'],
      run: function () { return { html: 'Most students get their first lesson within <strong>3–5 business days</strong>; peak seasons (summer, back-to-school) can take 1–2 weeks. Need something sooner? Message us on WhatsApp — we\'ll check the next available slot.' + acts(bookBtn(), waBtn('Hi, what is your earliest available lesson?')), chips: ['Hours', 'Pricing'] }; } },
    { id: 'approval', kw: ['approved', 'approval', 'mto', 'ministry', 'accredited', 'accreditation', 'licensed school', 'legit', 'legitimate', 'government approved', 'ministry approved', 'mto approved', 'bde approved', 'certificate', 'insurance discount'],
      run: function () { return { html: 'Transparency matters to us: <strong>GTA Driving Academy and our curriculum, including the BDE program, are not yet approved by the Ontario Ministry of Transportation (MTO). Approval is in process.</strong><br><br>Until it is granted, we can\'t offer a Ministry-approved BDE certificate, a G2 waiting-period reduction or an approved-course insurance discount. We\'ll update this as soon as our status changes.' + acts(btn('Ask us directly', 'contact.html', 'pri'), waBtn('Hi, what is the current approval status of your program?', 'Ask on WhatsApp')), chips: ['Pricing', 'Our instructors', 'Talk to a person'] }; } },
    { id: 'trust', kw: ['trust', 'trusted', 'reviews', 'review', 'rating', 'ratings', 'reputation', 'experience', 'safe', 'safety', 'why choose', 'why you', 'about you', 'about us', 'who are you'],
      run: function () { return { html: 'We\'ve served the GTA since 2019: <strong>3,200+ lessons taught</strong>, a <strong>96% student pass rate</strong>, background-checked instructors, dual-brake vehicles and $2M+ insurance. Our mission is simple — <em>Drive Safe. Keep Roads Safe. Keep Families Safe.</em>' + acts(btn('Our story', 'about.html', 'sec'), bookBtn()), chips: ['Our instructors', 'Pricing'] }; } },
    { id: 'community', kw: ['community', 'workshop', 'workshops', 'free workshop', 'pledge', 'school partnership', 'driving for good', 'volunteer', 'give back'],
      run: function () { return { html: 'We give back through a <strong>free monthly teen defensive-driving workshop</strong>, a reduced-cost <strong>scholarship program</strong>, a <strong>Safe Driver Pledge</strong> for graduates and school partnerships across the GTA.' + acts(btn('Learn more', 'about.html', 'sec'), btn('Contact us', 'contact.html', 'sec')), chips: ['Discounts', 'Pricing'] }; } },
    { id: 'services', kw: ['service', 'services', 'program', 'programs', 'course', 'courses', 'offer', 'what do you teach', 'what do you offer', 'lessons', 'lesson', 'training', 'learn to drive', 'classes'],
      run: function () { return { html: 'We offer six programs:<ul><li><strong>G1 coaching</strong> — written-test prep</li><li><strong>G2 in-car lessons</strong> — singles &amp; packages</li><li><strong>Full G highway</strong> — 400-series training</li><li><strong>Refresher</strong> — adults, seniors, newcomers</li><li><strong>Winter clinic</strong> — skid &amp; black-ice skills</li><li><strong>BDE-style teen course</strong> — Ministry (MTO) approval in process</li></ul>Tell me where you are in the licence process and I\'ll point you to the right one.' + acts(btn('All services', 'services.html', 'sec'), bookBtn()), chips: ['Help me choose', 'Pricing'] }; } },
    { id: 'contact', kw: ['contact', 'phone', 'email', 'whatsapp', 'reach', 'call', 'address', 'office', 'visit'],
      run: function () { return { html: 'Reach us any way you like — we typically reply within <strong>2 hours</strong> during business hours:<br>📞 <a href="tel:' + BIZ.tel + '">' + BIZ.phone + '</a><br>✉️ <a href="mailto:' + BIZ.email + '">' + BIZ.email + '</a><br>WhatsApp is the fastest.' + acts(waBtn(), callBtn(), btn('Contact form', 'contact.html', 'sec')), chips: ['Hours', 'Service areas'] }; } },
    { id: 'book', kw: ['book', 'booking', 'schedule', 'appointment', 'reserve', 'sign up', 'signup', 'register', 'enrol', 'enroll', 'get started'],
      run: function () { return startBooking(); } },
    { id: 'choose', kw: ['help me choose', 'which', 'recommend', 'recommendation', 'suggest', 'not sure', 'unsure', 'what should i', 'best for me', 'where do i start', 'advice', 'guide me', 'confused', 'what do i take', 'what do i book'],
      run: function () { return startChoose(); } }
  ];

  /* ───────────── Scoring engine ───────────── */
  function scoreIntent(intent, text, tokens) {
    var score = 0, stemmed = tokens.map(stem);
    intent.kw.forEach(function (k) {
      var kn = norm(k);
      if (!kn) return;
      if (kn === '$') { if (text.indexOf('$') !== -1) score += 3; return; }
      if (kn.indexOf(' ') !== -1) {
        if (hasPhrase(text, kn)) score += 3 + kn.split(' ').length * 0.5;
      } else {
        var ks = stem(kn);
        for (var i = 0; i < tokens.length; i++) {
          if (tokens[i] === kn || stemmed[i] === ks) { score += 2.5; break; }
          if (kn.length >= 5 && tokens[i].length >= 5 && lev(tokens[i], kn) <= 1) { score += 1.5; break; }
        }
      }
    });
    return score;
  }

  function isPriceQ(t) { return /\b(price|prices|pricing|cost|costs|how much|fee|fees|rate|rates|charge|cheap|afford|quote)\b|\$/.test(t); }

  function bestIntent(t, tokens, skip) {
    var best = null;
    INTENTS.forEach(function (it) {
      if (skip && skip.indexOf(it.id) !== -1) return;
      var sc = scoreIntent(it, t, tokens);
      // very short intents (greetings) shouldn't hijack long questions
      if (it.max && tokens.length > it.max + 2) sc = 0;
      if (sc > 0 && (!best || sc > best.score)) best = { intent: it, score: sc };
    });
    return best;
  }

  function answer(raw) {
    var t = norm(raw), tokens = t.split(' ').filter(Boolean);
    if (!tokens.length) return null;

    var svc = detectService(t);
    // package questions get the package table (even when a price is asked)
    if ((!svc || svc === 'g2') && /\b(5|10|20|five|ten|twenty) (lesson|lessons|pack|packs|package)\b|\bpackages?\b|\bbundles?\b/.test(t)) {
      return INTENTS.filter(function (i) { return i.id === 'packages'; })[0].run();
    }
    if (svc) {
      if (isPriceQ(t)) {
        var s = SERVICES[svc]; state.ctx.service = svc;
        return { html: '<strong>' + s.name + '</strong> — ' + esc(s.short) + '.<br>' + s.html + acts(bookBtn(), btn('All prices', 'pricing.html', 'sec')), chips: ['Discounts', 'Help me choose', 'Payment options'] };
      }
      if (/\b(book|schedule|reserve|sign up|signup|enroll|enrol)\b/.test(t)) { state.ctx.service = svc; return startBooking(svc); }
      // let strongly-matching topics (cancel, hours, payment…) win over a mere service mention
      var other = bestIntent(t, tokens, ['services', 'trust', 'first', 'howsoon', 'contact', 'choose', 'human', 'greet', 'thanks', 'bye', 'price', 'packages', 'book']);
      if (!other || other.score < 5.5) return serviceReply(svc);
    }
    if (!svc && state.ctx.service && /^(how much|and the price|price|cost|what about the price|how much is (it|that)|and cost|and the cost)\b/.test(t)) {
      var cs = SERVICES[state.ctx.service];
      return { html: '<strong>' + cs.name + '</strong> — ' + esc(cs.short) + '.' + acts(bookBtn(), btn('All prices', 'pricing.html', 'sec')), chips: ['Discounts', 'Help me choose'] };
    }
    if (/\binsurance\b/.test(t) && /(discount|premium|cheaper|reduce|lower|save)/.test(t)) return INTENTS.filter(function (i) { return i.id === 'approval'; })[0].run();
    var best = bestIntent(t, tokens);
    if (best && best.score >= 2.5) { state.ctx.topic = best.intent.id; return best.intent.run(); }
    return null;
  }

  function fallback() {
    return { html: 'I\'m not sure I have that one — I don\'t want to guess. Our team can answer it directly:' + acts(waBtn(), callBtn(), btn('Email', 'mailto:' + BIZ.email, 'sec')) + '<div style="margin-top:8px">Or try one of these:</div>', chips: ['Pricing', 'Help me choose', 'Book a lesson', 'Hours & areas'] };
  }

  /* ───────────── Flow: Help me choose / Book a lesson ───────────── */
  var CHOOSE = {
    q1: { text: 'Let\'s find your fit. <strong>Where are you in the licence process?</strong>', opts: ['I\'m studying for the G1', 'I have my G1 (want G2)', 'I have my G2 (want Full G)', 'I\'m a licensed driver who needs a refresher', 'Teen interested in BDE'] },
    q2: { text: 'And how comfortable are you behind the wheel?', opts: ['Total beginner', 'Some practice', 'Test is soon'] }
  };
  var SERVICE_CHIPS = ['G2 lessons', 'Mock test', 'Full G highway', 'Refresher', 'G1 coaching', 'Winter clinic', 'Cancel'];

  function startBooking(pre) {
    if (pre && SERVICES[pre] && pre !== 'bde') {
      state.flow = { type: 'book', step: 'name', data: { service: SERVICES[pre].name } }; save();
      return { html: 'Happy to set up <strong>' + SERVICES[pre].name + '</strong>. I\'ll collect a few details and hand you to the team to confirm. What\'s your <strong>first name</strong>?', chips: ['Cancel'] };
    }
    state.flow = { type: 'book', step: 'service', data: {} }; save();
    return { html: 'Great — I\'ll collect a few details and hand you off to the team to confirm. <strong>Which service do you want?</strong>', chips: SERVICE_CHIPS };
  }
  function startChoose() {
    state.flow = { type: 'choose', step: 'q1', data: {} }; save();
    return { html: CHOOSE.q1.text, chips: CHOOSE.q1.opts.concat(['Cancel']) };
  }

  function recommend(stage, level) {
    var r = { title: '', body: '', primary: ['Book a lesson', 'booking.html'], svc: 'g2' };
    if (stage === 'g1') { r.title = 'G1 coaching + free study resources'; r.body = 'Start with our free online G1 study guide and 20+ mock tests. If you want extra confidence, add a <strong>$45 one-on-one coaching session</strong>. When you pass, move straight to G2 lessons.'; r.svc = 'g1'; }
    else if (stage === 'g2') {
      if (level === 'beginner') { r.title = 'G2 — 20-lesson package ($900)'; r.body = 'For a true beginner the <strong>20-lesson package</strong> is the best value at $45/lesson, with priority scheduling and Full G prep included. Prefer to start smaller? The <strong>10-pack ($500)</strong> is our most popular.'; }
      else if (level === 'test') { r.title = 'Mock road test + 5-lesson pack'; r.body = 'With the test close, book a <strong>$55 mock road test</strong> to find weak spots, then a <strong>5-lesson pack ($260)</strong> to fix them on the real DriveTest routes.'; }
      else { r.title = 'G2 — 10-lesson package ($500)'; r.body = 'With some practice already, the <strong>10-lesson package</strong> ($50/lesson, our most popular) gives you time to polish skills and includes a test-readiness assessment. Add a $55 mock test before your road test.'; }
    }
    else if (stage === 'fullg') { r.title = 'Full G highway training'; r.body = level === 'test' ? 'Book a <strong>$185 highway session</strong> now and a $55 mock test right after — that usually covers merging, passing and exits.' : 'The <strong>3-session pack ($510)</strong> builds 400-series confidence step by step; a single <strong>$185 session</strong> works if you\'re already comfortable.'; r.svc = 'fullg'; }
    else if (stage === 'refresher') { r.title = 'Refresher lessons'; r.body = level === 'beginner' ? 'The <strong>5-pack ($395)</strong> lets us rebuild confidence gradually at your pace — patient, judgment-free instructors.' : 'Start with a single <strong>$55 lesson</strong> so we can assess your level and build a plan; upgrade to the 5-pack ($395) if it helps.'; r.svc = 'refresher'; }
    else { r.title = 'BDE-style program (approval in process)'; r.body = 'Our <strong>BDE-style program</strong> is 20 hours classroom + 10 hours in-car, but it is <strong>not yet MTO-approved (approval in process)</strong>, so it can\'t shorten the G2 wait or earn an approved-course insurance discount yet. Contact us for the current status and pricing.'; r.primary = ['Ask about BDE', 'contact.html']; r.svc = 'bde'; }
    return r;
  }
  function finishChoose(stage, level) {
    var r = recommend(stage, level); state.flow = null; state.ctx.service = r.svc; save();
    return { html: '✅ <strong>My recommendation: ' + r.title + '</strong><br>' + r.body + acts(btn(r.primary[0], r.primary[1], 'pri'), btn('See pricing', 'pricing.html', 'sec'), waBtn('Hi, I used your chat guide and it suggested: ' + r.title + '. Can you help me get started?', 'Talk to us')), chips: ['Discounts', 'Book a lesson', 'Payment options'] };
  }

  function flowStep(raw) {
    var f = state.flow, t = norm(raw);
    if (/^(cancel|stop|exit|quit|never mind|nevermind|menu|start over)$/.test(t)) {
      state.flow = null; save();
      return { html: 'No problem — I\'ve cancelled that. What else can I help with?', chips: ['Pricing', 'Help me choose', 'Book a lesson', 'Hours & areas'] };
    }
    if (f.type === 'book' && f.step !== 'service' && (/\?\s*$/.test(raw.trim()) || /^(pricing|help me choose|hours|hours & areas|discounts|payment options|talk to a person)$/i.test(raw.trim()))) {
      state.flow = null; save(); return null;   // a real question: answer it normally
    }
    if (f.type === 'choose') {
      if (f.step === 'q1') {
        var st = /bde|teen/.test(t) ? 'bde'
          : /refresh|licensed|rusty|nervous/.test(t) ? 'refresher'
          : /full/.test(t) ? 'fullg'
          : /g1/.test(t) && /study|studying|prepar|written/.test(t) ? 'g1'
          : /g2|have my g1|lesson/.test(t) ? 'g2'
          : /g1|study/.test(t) ? 'g1' : null;
        if (!st) return { html: 'Please pick the option that fits best:', chips: CHOOSE.q1.opts.concat(['Cancel']) };
        f.data.stage = st;
        if (st === 'g1' || st === 'bde') return finishChoose(st, 'some');
        f.step = 'q2'; save();
        return { html: CHOOSE.q2.text, chips: CHOOSE.q2.opts.concat(['Cancel']) };
      }
      if (f.step === 'q2') {
        var lv = /begin|total|never|first|scared|nervous/.test(t) ? 'beginner' : /soon|test|week|days/.test(t) ? 'test' : /some|practice|little|bit/.test(t) ? 'some' : null;
        if (!lv) return { html: 'Which sounds most like you?', chips: CHOOSE.q2.opts.concat(['Cancel']) };
        return finishChoose(f.data.stage, lv);
      }
    }
    if (f.type === 'book') {
      if (f.step === 'service') {
        var map = [['g2', /g2|in car|lesson/], ['mock', /mock|practice/], ['fullg', /full|highway/], ['refresher', /refresh/], ['g1', /g1|coach/], ['winter', /winter/]];
        var pick = null; map.forEach(function (m) { if (!pick && m[1].test(t)) pick = m[0]; });
        if (!pick && state.ctx.service && SERVICES[state.ctx.service] && state.ctx.service !== 'bde' && /^(yes|yeah|yep|ok|okay|sure)$/.test(t)) pick = state.ctx.service;
        if (!pick) return { html: 'Please choose a service so I can pass it to the team:', chips: SERVICE_CHIPS };
        f.data.service = SERVICES[pick].name; f.step = 'name'; save();
        return { html: 'Got it — <strong>' + SERVICES[pick].name + '</strong>. What\'s your <strong>first name</strong>?', chips: ['Cancel'] };
      }
      if (f.step === 'name') {
        var nm = raw.trim().replace(/[^\p{L}\p{M}'\- ]/gu, '').slice(0, 40);
        if (nm.length < 2) return { html: 'Could you share your first name?', chips: ['Cancel'] };
        f.data.name = nm; f.step = 'area'; save();
        return { html: 'Nice to meet you, <strong>' + esc(nm) + '</strong>! Which <strong>city or neighbourhood</strong> should we pick you up in?', chips: ['Toronto', 'Scarborough', 'Markham', 'Mississauga', 'Brampton', 'Vaughan', 'Cancel'] };
      }
      if (f.step === 'area') {
        var ar = raw.trim().replace(/[<>]/g, '').slice(0, 60);
        if (ar.length < 2) return { html: 'Which city or area are you in?', chips: ['Cancel'] };
        f.data.area = ar; f.step = 'time'; save();
        return { html: 'And when works best for you?', chips: ['Weekday daytime', 'Weekday evening', 'Weekends', 'Flexible', 'Cancel'] };
      }
      if (f.step === 'time') {
        f.data.time = raw.trim().replace(/[<>]/g, '').slice(0, 60); state.flow = null;
        var d = f.data;
        var msg = 'Hi GTA Driving Academy! I\'d like to book: ' + d.service + '. Name: ' + d.name + '. Area: ' + d.area + '. Preferred time: ' + d.time + '. Please confirm availability and price. Thank you!';
        save();
        return { html: 'Thanks, <strong>' + esc(d.name) + '</strong>! Here\'s your request:' + table([['Service', esc(d.service)], ['Area', esc(d.area)], ['Preferred time', esc(d.time)]]) +
          '<div style="margin-top:8px">Send it to the team in one tap — they\'ll confirm the slot and price. Prefer the full online form? That works too.</div>' +
          acts(btn(ICON.wa + ' Send on WhatsApp', waLink(msg), 'wa', true), btn('Email it', 'mailto:' + BIZ.email + '?subject=' + encodeURIComponent('Lesson request — ' + d.service) + '&body=' + encodeURIComponent(msg), 'sec'), btn('Full booking form', 'booking.html', 'sec')), chips: ['Pricing', 'Discounts'] };
      }
    }
    state.flow = null; return null;
  }

  /* ───────────── Message handling ───────────── */
  var busy = false;
  function reply(res) {
    var typing = renderMsg('<div class="gda-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></div>', 'bot');
    typing.style.padding = '0';
    busy = true; setChips([]);
    var delay = Math.min(900, 380 + (res.html ? res.html.length * 0.4 : 0));
    setTimeout(function () {
      typing.remove(); busy = false;
      addMsg(res.html, 'bot'); setChips(res.chips || []);
    }, delay);
  }

  function handleUser(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    addMsg(esc(text), 'user'); inputEl.value = '';
    var res = null;
    if (state.flow) res = flowStep(text);
    if (!res) res = answer(text);
    reply(res || fallback());
  }

  /* ───────────── Open / close ───────────── */
  function updateStatus() {
    var st = status();
    document.getElementById('gda-stext').textContent = st.text;
    document.getElementById('gda-sdot').className = 'gda-status-dot' + (st.open ? ' on' : '');
  }
  function greeting() {
    return { html: 'Hi! 👋 I\'m the <strong>' + BIZ.name + '</strong> assistant. I can answer questions about <strong>pricing, programs, booking, hours and service areas</strong> — or help you pick the right lessons in 30 seconds.', chips: ['Pricing', 'Help me choose', 'Book a lesson', 'Hours & areas'] };
  }
  function openChat() {
    win.classList.add('gda-open'); preview.classList.remove('gda-show');
    bubble.setAttribute('aria-expanded', 'true'); bubble.classList.add('gda-seen');
    updateStatus();
    if (!state.opened) {
      state.opened = true; var g = greeting(); addMsg(g.html, 'bot'); setChips(g.chips);
    }
    scrollDown(); setTimeout(function () { inputEl.focus(); }, 60);
    try { sessionStorage.setItem('gdaPreviewShown', '1'); } catch (e) {}
  }
  function closeChat() {
    win.classList.remove('gda-open'); bubble.setAttribute('aria-expanded', 'false'); bubble.focus();
  }
  function reset() {
    state = { msgs: [], ctx: { service: null, topic: null }, flow: null, chips: [], opened: true };
    messagesEl.innerHTML = ''; try { sessionStorage.removeItem(STORE); } catch (e) {}
    var g = greeting(); addMsg(g.html, 'bot'); setChips(g.chips); inputEl.focus();
  }

  bubble.addEventListener('click', function () { win.classList.contains('gda-open') ? closeChat() : openChat(); });
  document.getElementById('gda-chat-close').addEventListener('click', closeChat);
  document.getElementById('gda-chat-reset').addEventListener('click', reset);
  document.getElementById('gda-chat-input-row').addEventListener('submit', function (e) { e.preventDefault(); handleUser(inputEl.value); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && win.classList.contains('gda-open')) closeChat(); });
  preview.addEventListener('click', function (e) { if (e.target.id === 'gda-preview-close') { e.stopPropagation(); preview.classList.remove('gda-show'); return; } openChat(); });

  /* Restore previous conversation in this browser session */
  load();
  if (state.msgs.length) {
    state.msgs.forEach(function (m) { renderMsg(m.h, m.s); });
    bubble.classList.add('gda-seen');
    setChips(state.chips);
  }
  setInterval(function () { if (win.classList.contains('gda-open')) updateStatus(); }, 60000);

  /* Gentle one-time invitation (never if already chatted or dismissed this session) */
  setTimeout(function () {
    if (state.opened || win.classList.contains('gda-open')) return;
    try { if (sessionStorage.getItem('gdaPreviewShown')) return; sessionStorage.setItem('gdaPreviewShown', '1'); } catch (e) {}
    preview.classList.add('gda-show');
    setTimeout(function () { preview.classList.remove('gda-show'); }, 14000);
  }, 5000);

  /* Public hook so any page button can open the assistant: <a href="#chat" data-open-chat> */
  window.gdaOpenChat = openChat;
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-open-chat]');
    if (t) { e.preventDefault(); openChat(); }
  });
})();
