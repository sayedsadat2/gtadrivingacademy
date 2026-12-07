/* GTA Driving Academy — analytics hook.
 *
 * HOW TO TURN IT ON
 *   1. Create a Google Analytics 4 property and copy its Measurement ID (looks like G-ABC123XYZ9).
 *   2. Paste it into GA_MEASUREMENT_ID below and deploy.
 *
 * Until an ID is set this file loads nothing and sends nothing.
 * Once set, it records page views plus these booking-related events:
 *   book_click      – any link to booking.html
 *   phone_click     – any tel: link
 *   email_click     – any mailto: link
 *   whatsapp_click  – any WhatsApp link
 *   generate_lead   – the thank-you page (a completed booking or enquiry)
 * In GA4, mark generate_lead as a key event to see which pages and sources produce bookings.
 */
(function () {
  'use strict';
  var GA_MEASUREMENT_ID = ''; // e.g. 'G-ABC123XYZ9'

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  if (!GA_MEASUREMENT_ID) return;

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_MEASUREMENT_ID);
  document.head.appendChild(s);

  gtag('js', new Date());
  gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });

  function send(name, label) {
    gtag('event', name, { event_label: label, page_path: location.pathname });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/(^|\/)booking\.html/.test(href)) send('book_click', href);
    else if (href.indexOf('tel:') === 0) send('phone_click', href);
    else if (href.indexOf('mailto:') === 0) send('email_click', href);
    else if (/wa\.me|whatsapp\.com/.test(href)) send('whatsapp_click', href);
  });

  if (/thank-you\.html$/.test(location.pathname)) send('generate_lead', 'thank-you');
})();
