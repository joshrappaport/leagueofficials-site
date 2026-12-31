/* Counts visits to this website and taps on its buttons, with PostHog.
   Nothing is stored on the visitor's device: no cookie, and a new random number for each page view.
   Sent: the page's path, the site the visit came from, the tags in our own links (utm_...), phone or
   computer, and which button was tapped. Never sent: the rest of the address (it can hold a game,
   a token or an email), what anyone types, or the visitor's IP address: $ip is blanked.
   Do not add this file to the pages that open with a private link: about-you, admin, board40,
   confirm, email-confirmed, reset-password.
   To leave your own phone out, open leagueofficials.app/?count=off once on it (?count=on undoes it). */
(function () {
  var KEY = 'phc_xnppvC2SuKvZ6E5kucEr3cXEqYsTNoZEtDy8HPhbvKwp';
  var APP_STORE = 'apps.apple.com';
  var PROVIDER = '128716501';

  var q;
  try { q = new URLSearchParams(location.search); } catch (e) { return; }
  // A tag is letters, numbers, - and _ only, so an address pasted into one is not passed on.
  function tag(name) {
    var v = (q.get(name) || '').toLowerCase();
    return /^[a-z0-9_-]{1,40}$/.test(v) ? v : undefined;
  }
  var source = tag('utm_source'), medium = tag('utm_medium'), campaign = tag('utm_campaign');

  var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
  if (document.documentElement.hasAttribute('data-not-found')) path = '/404';

  var off = false;
  try {
    if (q.get('count') === 'off') localStorage.setItem('lo-count', 'off');
    if (q.get('count') === 'on') localStorage.removeItem('lo-count');
    off = localStorage.getItem('lo-count') === 'off';
  } catch (e) { /* storage is blocked: count as usual */ }
  if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl) off = true;
  if (location.hostname !== 'leagueofficials.app') off = true;

  var id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'v-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  var from;
  try { from = document.referrer ? new URL(document.referrer).hostname : undefined; } catch (e) { /* none */ }

  function send(event, more) {
    if (off) return;
    var p = {
      $process_person_profile: false, $geoip_disable: true, $ip: '0.0.0.0',
      page: path, came_from: from, new_visit: from !== location.hostname,
      utm_source: source, utm_medium: medium, utm_campaign: campaign,
      device: /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'computer'
    };
    for (var k in more) p[k] = more[k];
    try {
      fetch('https://us.i.posthog.com/i/v0/e/', {
        method: 'POST', keepalive: true, credentials: 'omit', headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ api_key: KEY, event: event, distinct_id: id, properties: p })
      }).catch(function () {});
    } catch (e) { /* counting never gets in the way of the page */ }
  }

  send('site_page_viewed');

  // Which button. Anything else on the page is not counted.
  function buttonFor(a) {
    var href = a.getAttribute('href') || '';
    if (a.hostname === APP_STORE) return 'app_store';
    if (a.hostname === 'app.leagueofficials.app') return 'web_app';
    if (/^leagueofficials:/.test(href)) return 'open_app';
    if (/^mailto:/.test(href)) return /subject=Set%20up/.test(href) ? 'set_up_league' : 'email';
    if (/^sms:/.test(href)) return 'text_a_friend';
    if (/#start$/.test(href)) return 'set_up_league';
    return null;
  }

  // Apple reports a download under the campaign name in the link. It shows a name only after five
  // people install from it, so the name is the source alone and not the campaign.
  function tagAppStore(a) {
    var u = new URL(a.href);
    u.searchParams.set('pt', PROVIDER);
    u.searchParams.set('ct', (source || 'site').slice(0, 30));
    u.searchParams.set('mt', '8');
    a.href = u.toString();
  }

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    var button = a && buttonFor(a);
    if (!button) return;
    try { if (button === 'app_store') tagAppStore(a); } catch (err) { /* the plain link still works */ }
    send('site_button_tapped', { button: button });
  }, true);

  // Each is sent only after our server has answered that it has the entry.
  var FORMS = { keep_me_posted_sent: 'keep_me_posted', league_inquiry_sent: 'league_inquiry', league_inquiry_test: 'league_inquiry_test' };
  window.countSite = function (event) { if (FORMS.hasOwnProperty(event)) send('site_form_sent', { form: FORMS[event] }); };
})();
