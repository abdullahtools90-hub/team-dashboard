/* Makes a page installable as a phone app ("Add to Home screen").
 * Load in <head> BEFORE the page script:
 *   <script src="/team-dashboard/pwa.js" data-name="My Videos" data-icon="member"></script>
 * - Remembers the secret #token on this device, so the installed app opens straight to the right account.
 * - Builds the web-app manifest on the fly with that token in start_url.
 * - Shows an "Install app" button (Android: real prompt, iPhone: short steps).
 */
(function () {
  var me = document.currentScript;
  var NAME = (me && me.getAttribute('data-name')) || 'Team App';
  var ICON = (me && me.getAttribute('data-icon')) || 'member';
  var ROOT = location.origin + '/team-dashboard/';
  var KEY = 'pwa-key:' + location.pathname;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  // 1) Token: save it, or bring it back when the app opens without it
  var h = (location.hash || '').replace(/^#/, '');
  if (/^[a-f0-9]{64}$/.test(h)) store(KEY, h);
  else {
    var saved = store(KEY);
    if (saved && /^[a-f0-9]{64}$/.test(saved)) { history.replaceState(null, '', location.pathname + location.search + '#' + saved); h = saved; }
  }

  // 2) Manifest + icons + iPhone tags
  var icon = function (n) { return ROOT + 'icons/' + ICON + '-' + n + '.png'; };
  var dir = location.origin + location.pathname.replace(/[^/]*$/, '');
  var manifest = {
    name: NAME, short_name: NAME.length > 12 ? NAME.slice(0, 12) : NAME,
    id: location.pathname,
    start_url: location.origin + location.pathname + (h ? '#' + h : ''),
    scope: dir, display: 'standalone', orientation: 'portrait',
    background_color: '#0b0f17', theme_color: '#0b0f17',
    icons: [
      { src: icon('192'), sizes: '192x192', type: 'image/png' },
      { src: icon('512'), sizes: '512x512', type: 'image/png' },
      { src: icon('maskable'), sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
  function add(tag, attrs) { var e = document.createElement(tag); for (var a in attrs) e.setAttribute(a, attrs[a]); document.head.appendChild(e); }
  add('link', { rel: 'manifest', href: URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' })) });
  add('meta', { name: 'theme-color', content: '#0b0f17' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' });
  add('meta', { name: 'apple-mobile-web-app-title', content: manifest.short_name });
  add('link', { rel: 'apple-touch-icon', href: icon('180') });

  // 3) Service worker (needed for the install prompt)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT }).catch(function () {}); });
  }

  // Pull down to refresh inside the installed app (taps the page's own Refresh button)
  if (standalone) {
    window.addEventListener('load', function () {
      var y0 = null, dy = 0, ind = document.createElement('div');
      ind.id = 'ptr';
      ind.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>';
      document.body.appendChild(ind);
      var busy = function () { return document.querySelector('.modal.show,.ov.show,#pwaTip.show'); };
      document.addEventListener('touchstart', function (e) { y0 = (window.scrollY <= 0 && !busy()) ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
      document.addEventListener('touchmove', function (e) {
        if (y0 === null) return;
        dy = Math.max(0, e.touches[0].clientY - y0);
        ind.style.transform = 'translateY(' + (Math.min(dy, 110) - 70) + 'px) rotate(' + dy * 2 + 'deg)';
      }, { passive: true });
      document.addEventListener('touchend', function () {
        if (y0 === null) return;
        var btn = document.getElementById('refreshBtn') || document.getElementById('syncBtn');
        if (dy > 80 && btn && !btn.disabled) {
          ind.classList.add('go'); ind.style.transform = 'translateY(20px)'; btn.click();
          setTimeout(function () { ind.classList.remove('go'); ind.style.transform = ''; }, 1200);
        } else ind.style.transform = '';
        y0 = null;
      });
    });
  }

  if (standalone || !h) return;   // already an app, or no valid link -> no install button

  // 4) Install button
  var deferred = null;
  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var css = '#pwaBtn{position:fixed;left:50%;bottom:18px;transform:translateX(-50%) translateY(120px);z-index:9999;display:flex;align-items:center;gap:8px;' +
    'padding:12px 18px;border:0;border-radius:999px;font:600 14px system-ui,sans-serif;color:#fff;cursor:pointer;' +
    'background:linear-gradient(135deg,#7c5cff,#22d3ee);box-shadow:0 10px 30px rgba(124,92,255,.45);transition:transform .35s cubic-bezier(.2,.9,.3,1.3)}' +
    '#pwaBtn.show{transform:translateX(-50%) translateY(0)}#pwaBtn .x{margin-left:4px;opacity:.75;font-size:13px}' +
    '#pwaTip{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);display:none;align-items:flex-end;justify-content:center}' +
    '#pwaTip.show{display:flex}#pwaTip .b{background:#151c2b;color:#e5e7eb;border:1px solid #243049;border-radius:18px 18px 0 0;' +
    'padding:20px 20px 28px;max-width:460px;width:100%;font:15px/1.6 system-ui,sans-serif}#pwaTip b{color:#fff}' +
    '#pwaTip .ok{margin-top:14px;width:100%;padding:12px;border:0;border-radius:12px;font:600 15px system-ui;color:#fff;background:linear-gradient(135deg,#7c5cff,#22d3ee)}';
  function ui() {
    if (document.getElementById('pwaBtn') || store('pwa-hide:' + location.pathname) === '1') return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var b = document.createElement('button'); b.id = 'pwaBtn'; b.type = 'button';
    b.innerHTML = '📲 <span>Install app</span><span class="x" aria-label="Close">✕</span>';
    document.body.appendChild(b);
    setTimeout(function () { b.classList.add('show'); }, 600);
    b.addEventListener('click', function (e) {
      if (e.target.className === 'x') { b.remove(); store('pwa-hide:' + location.pathname, '1'); return; }
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (r) { if (r.outcome === 'accepted') b.remove(); deferred = null; });
      } else tip();
    });
  }
  function tip() {
    var t = document.getElementById('pwaTip');
    if (!t) {
      t = document.createElement('div'); t.id = 'pwaTip';
      t.innerHTML = '<div class="b">' + (ios
        ? '<b>iPhone pe app install karo</b><br>1. Safari ke neeche <b>Share</b> button (⬆️) dabao<br>2. <b>Add to Home Screen</b> select karo<br>3. Upar <b>Add</b> dabao'
        : '<b>App install karo</b><br>1. Chrome mein upar right pe <b>⋮</b> (3 dots) dabao<br>2. <b>Add to Home screen</b> ya <b>Install app</b> select karo<br>3. <b>Install</b> dabao') +
        '<br><br>Phir home screen se seedha app khulegi, link dobara nahi chahiye.<button class="ok" type="button">Theek hai</button></div>';
      document.body.appendChild(t);
      t.addEventListener('click', function (e) { if (e.target === t || e.target.className === 'ok') t.classList.remove('show'); });
    }
    t.classList.add('show');
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; ui(); });
  window.addEventListener('appinstalled', function () { var b = document.getElementById('pwaBtn'); if (b) b.remove(); });
  // iPhone has no install prompt event: show the button with steps
  window.addEventListener('load', function () { if (ios || /android/i.test(navigator.userAgent)) setTimeout(ui, 2500); });
})();
