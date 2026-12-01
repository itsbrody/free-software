// ==UserScript==
// @name         LinkedIn: Alle Mitteilungen als gelesen markieren
// @name:en      LinkedIn: Mark All Notifications as Read
// @namespace    github.com/itsbrody/free-software
// @version      1.1.9
// @description  Fügt auf der LinkedIn-Mitteilungsseite einen Button "✓ Alle gelesen" hinzu, der alle ungelesenen Mitteilungen auf einmal als gelesen markiert.
// @description:en  Adds a "✓ Read all" button to the LinkedIn notifications page that marks all unread notifications as read at once.
// @author       Wolfgang (https://klare-beratung.de/freie-software)
// @license      MIT
// @homepageURL  https://github.com/itsbrody/free-software/tree/main/linkedin/mark-all-read
// @supportURL   https://github.com/itsbrody/free-software/issues
// @updateURL    https://raw.githubusercontent.com/itsbrody/free-software/main/linkedin/mark-all-read/linkedin-mark-all-read.user.js
// @downloadURL  https://raw.githubusercontent.com/itsbrody/free-software/main/linkedin/mark-all-read/linkedin-mark-all-read.user.js
// @match        https://www.linkedin.com/*
// @noframes
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 Wolfgang, Clear Consulting LLC
// Lizenz: MIT, siehe https://opensource.org/license/mit

(function () {
  'use strict';

  // Nur im obersten Dokument laufen, nicht in eingebetteten Frames
  // (LinkedIns Prefetch-/Tracking-Container unter /preload/, /tscp-serving/).
  if (window !== window.top) return;

  // ---------------------------------------------------------------------------
  // Konfiguration
  // ---------------------------------------------------------------------------
  var DEBUG                   = false;  // true: Ablauf in der Konsole protokollieren
  var OPEN_TAB                = false;  // true: Beitrag zusätzlich im Hintergrund-Reiter öffnen
                                        // (Rückfallebene, falls LinkedIn den Gelesen-Status
                                        // künftig erst beim Laden des Beitrags setzt)
  var DELAY_BETWEEN_CLICKS_MS = 800;
  var SCROLL_PAUSE_MS         = 2000;
  var MAX_ITERATIONS          = 20;
  var MAX_EMPTY_SCROLLS       = 2;      // Abbruch nach N Scrolls ohne neue Karten
  var PROCESSED_ATTR          = 'data-mark-read-done';
  var BUTTON_ID               = 'li-mark-all-read-btn';

  function log() {
    if (!DEBUG) return;
    var args = Array.prototype.slice.call(arguments);
    args.unshift('[LI-Mark-Read]');
    console.log.apply(console, args);
  }

  // ---------------------------------------------------------------------------
  // i18n: Sprache aus dem <html lang="...">-Attribut
  // ---------------------------------------------------------------------------
  var LANG = (document.documentElement.lang || 'en').toLowerCase().substring(0, 2);

  var i18n = {
    de: {
      btn:      '✓ Alle gelesen',
      title:    'Alle sichtbaren Mitteilungen als gelesen markieren',
      start:    'Starte …',
      progress: ' markiert …',
      done:     ' Mitteilungen markiert.',
      none:     'Alles gelesen'
    },
    en: {
      btn:      '✓ Read all',
      title:    'Mark all visible notifications as read',
      start:    'Starting …',
      progress: ' marked …',
      done:     ' notifications marked.',
      none:     'All read'
    }
  };

  var t = i18n[LANG] || i18n.en;

  // ---------------------------------------------------------------------------
  // DOM-Merkmale (verifiziert November 2026)
  // ---------------------------------------------------------------------------
  //
  // LinkedIn verwendet seit dem Redesign nur noch generierte Klassennamen
  // (z.B. "jkfa2a jkfht3"), die sich mit jedem Build ändern. Das Skript
  // stützt sich deshalb ausschließlich auf Struktur, Attribute und URLs:
  //
  //   Ungelesen:  leeres <div aria-hidden="true"></div> (der blaue Punkt) als
  //               erstes Element seines Containers, direkt vor dem Bild der
  //               Karte. Das Bild ist je nach Mitteilungsart ein Profilbild
  //               (<figure>) oder ein Symbol (<svg>, z.B. bei Impressions).
  //               Bei gelesenen Karten fehlt der Punkt.
  //   Karten-Link: <hr role="presentation"> gefolgt von <a href="...">.
  //               Der Profil-Link (/in/...) liegt an anderer Stelle.
  //   Filterleiste: Elternelement von <a href=".../notifications/?filter=...">.

  var CARD_LINK_SELECTOR  = 'hr[role="presentation"] + a[href]';
  var ICON_SELECTOR       = 'figure, img, svg';
  var FILTER_LINK_SELECTOR = 'a[href*="/notifications/?filter="]';

  function isOnNotifications() {
    return window.location.pathname.indexOf('/notifications') === 0;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /**
   * Liefert alle noch nicht verarbeiteten Ungelesen-Punkte.
   */
  function findUnreadDots() {
    var candidates = document.querySelectorAll('div[aria-hidden="true"]:not([' + PROCESSED_ATTR + '])');
    var dots = [];
    for (var i = 0; i < candidates.length; i++) {
      var d = candidates[i];
      var next = d.nextElementSibling;
      if (d.children.length === 0 &&
          !d.textContent.trim() &&
          !d.previousElementSibling &&
          next &&
          (next.matches(ICON_SELECTOR) || next.querySelector(ICON_SELECTOR))) {
        dots.push(d);
      }
    }
    return dots;
  }

  /**
   * Klettert vom Punkt hoch bis zur Karte, also dem nächsten Vorfahren,
   * der den Karten-Link enthält.
   */
  function cardOf(dot) {
    var el = dot;
    while (el && !el.querySelector(CARD_LINK_SELECTOR)) el = el.parentElement;
    return el;
  }

  /**
   * Öffnet eine Adresse in einem Hintergrund-Reiter: über einen eigenen,
   * unsichtbaren Link mit simuliertem Strg+Klick. Der Klick wird am Link
   * gestoppt, damit er nicht bei LinkedIns eigener Klickbehandlung landet.
   * Nur aktiv mit OPEN_TAB = true.
   */
  function openInBackground(url) {
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.style.display = 'none';
    a.addEventListener('click', function (e) { e.stopPropagation(); });
    document.body.appendChild(a);
    a.dispatchEvent(new MouseEvent('click', {
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
      view: window
    }));
    a.remove();
  }

  /**
   * Markiert eine Karte als gelesen per simuliertem Strg+Klick auf den
   * Karten-Link. LinkedIns eigene Klickbehandlung setzt dabei den
   * Gelesen-Status serverseitig; ein Öffnen des Beitrags ist dafür nicht
   * nötig (verifiziert November 2026, Status bleibt auch nach Neuladen).
   *
   * Anschließend würde LinkedIn den Beitrag per window.open im Vordergrund
   * öffnen. Dieser Aufruf wird für die Dauer des Klicks abgefangen: mit
   * OPEN_TAB = false verworfen, mit OPEN_TAB = true in einen
   * Hintergrund-Reiter umgeleitet. Zurück kommt ein Platzhalter-
   * Fensterobjekt, damit LinkedIn nicht annimmt, das Öffnen sei blockiert
   * worden, und ersatzweise in diesem Reiter navigiert.
   */
  function markCardAsRead(card) {
    var link = card.querySelector(CARD_LINK_SELECTOR);
    if (!link) return;

    var origOpen = window.open;
    window.open = function (url) {
      log('window.open abgefangen:', url, '| Reiter öffnen:', OPEN_TAB);
      if (url && OPEN_TAB) openInBackground(String(url));
      return { closed: false, opener: null, focus: function () {}, close: function () {}, blur: function () {} };
    };

    try {
      link.dispatchEvent(new MouseEvent('click', {
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
        view: window
      }));
    } finally {
      window.open = origOpen;
    }
  }

  // ---------------------------------------------------------------------------
  // Hauptlogik
  // ---------------------------------------------------------------------------

  async function markAllAsRead(statusEl) {
    // statusEl ist der Button selbst: Status wird im Button-Text angezeigt
    var totalMarked = 0;
    var iteration = 0;
    var emptyScrolls = 0;

    statusEl.textContent = t.start;

    while (iteration < MAX_ITERATIONS && emptyScrolls < MAX_EMPTY_SCROLLS) {
      iteration++;
      var dots = findUnreadDots();

      if (dots.length === 0) {
        window.scrollTo(0, document.body.scrollHeight);
        await sleep(SCROLL_PAUSE_MS);
        dots = findUnreadDots();
        if (dots.length === 0) {
          emptyScrolls++;
          continue;
        }
      }

      emptyScrolls = 0;

      for (var i = 0; i < dots.length; i++) {
        dots[i].setAttribute(PROCESSED_ATTR, '1');
        var card = cardOf(dots[i]);
        if (!card) { log('Keine Karte zum Punkt gefunden'); continue; }

        markCardAsRead(card);

        totalMarked++;
        statusEl.textContent = totalMarked + t.progress;
        await sleep(DELAY_BETWEEN_CLICKS_MS);
      }
    }

    statusEl.textContent = totalMarked > 0 ? totalMarked + t.done : t.none;
    log('Fertig, markiert:', totalMarked, '| Durchläufe:', iteration);

    await sleep(5000);
    statusEl.textContent = t.btn;
  }

  // ---------------------------------------------------------------------------
  // UI: Button in der Filterleiste
  // ---------------------------------------------------------------------------
  //
  // Der Button wird einmalig erzeugt und in die Filterleiste gehängt. Baut
  // LinkedIn die Leiste neu auf (SPA-Wechsel, Neu-Rendern), fliegt er mit
  // raus und wird beim nächsten Fund wieder eingehängt. Klick-Handler
  // bleiben dabei erhalten, weil dasselbe Element verschoben wird.

  var btnEl = null;
  var running = false;
  var lastStateCheck = 0;
  var STATE_CHECK_MS = 500;   // Zähl-Intervall für ungelesene Karten

  /**
   * Graut den Button aus, solange keine ungelesenen Mitteilungen sichtbar
   * sind. Absichtlich deaktiviert statt ausgeblendet: Ein fehlender Button
   * wäre nicht von einem nicht laufenden Skript zu unterscheiden.
   * Während eines Laufs bleibt der Zustand unangetastet.
   */
  function updateButtonState() {
    if (running) return;
    var now = Date.now();
    if (now - lastStateCheck < STATE_CHECK_MS) return;
    lastStateCheck = now;

    var hasUnread = findUnreadDots().length > 0;
    if (btnEl.disabled === !hasUnread) return;

    btnEl.disabled = !hasUnread;
    btnEl.style.opacity = hasUnread ? '1' : '0.4';
    btnEl.style.cursor = hasUnread ? 'pointer' : 'default';
    btnEl.style.background = '#0a66c2';
  }

  function buildButton() {
    btnEl = document.createElement('button');
    btnEl.id = BUTTON_ID;
    btnEl.type = 'button';
    btnEl.textContent = t.btn;
    btnEl.title = t.title;
    btnEl.style.cssText = [
      'margin-left: auto',
      'align-self: center',
      'padding: 5px 12px',
      'border: 1px solid #0a66c2',
      'border-radius: 16px',
      'background: #0a66c2',
      'color: #fff',
      'font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      'font-size: 12px',
      'font-weight: 600',
      'cursor: pointer',
      'transition: background 0.2s',
      'white-space: nowrap',
      'line-height: 1.4'
    ].join(';');

    btnEl.addEventListener('mouseenter', function () {
      if (!btnEl.disabled) btnEl.style.background = '#004182';
    });
    btnEl.addEventListener('mouseleave', function () { btnEl.style.background = '#0a66c2'; });

    btnEl.addEventListener('click', function () {
      if (running || btnEl.disabled) return;
      running = true;
      btnEl.style.opacity = '0.6';
      btnEl.style.cursor = 'wait';
      markAllAsRead(btnEl).then(function () {
        running = false;
        btnEl.disabled = false;
        btnEl.style.opacity = '1';
        btnEl.style.cursor = 'pointer';
        lastStateCheck = 0;           // Zustand sofort neu bewerten
        updateButtonState();
      });
    });
  }

  /**
   * Liefert die sichtbare Filterleiste (falls LinkedIn versteckte Kopien
   * im DOM hält, wird die erste mit Layout-Box bevorzugt).
   */
  function findFilterBar() {
    var links = document.querySelectorAll(FILTER_LINK_SELECTOR);
    var fallback = null;
    for (var i = 0; i < links.length; i++) {
      var bar = links[i].parentElement;
      if (!bar) continue;
      if (bar.getClientRects().length > 0) return bar;
      if (!fallback) fallback = bar;
    }
    return fallback;
  }

  function ensureButton() {
    if (!isOnNotifications()) {
      if (btnEl.isConnected) btnEl.remove();
      return;
    }

    updateButtonState();

    // Hängt bereits sichtbar in einer Leiste: nichts weiter zu tun
    if (btnEl.isConnected && btnEl.getClientRects().length > 0) return;

    var bar = findFilterBar();
    if (!bar) return;

    bar.appendChild(btnEl);
    log('Button eingehängt');
  }

  // ---------------------------------------------------------------------------
  // Initialisierung
  // ---------------------------------------------------------------------------
  //
  // @match ist bewusst auf ganz linkedin.com gesetzt: LinkedIn ist eine SPA
  // und lädt bei internen Wechseln (Start -> Mitteilungen) nie neu. Ein
  // engeres @match führt dazu, dass Tampermonkey das Skript beim Verlassen
  // der Mitteilungsseite beendet und beim Rückwechsel nicht neu injiziert.

  buildButton();
  ensureButton();

  new MutationObserver(ensureButton).observe(document.body, { childList: true, subtree: true });

  // Prüfung mit jedem Bildaufbau: fängt Neu-Renderings ab, die zwischen
  // zwei Mutationen liegen. ensureButton() kehrt sofort zurück, wenn der
  // Button bereits sichtbar eingehängt ist, die Last ist also gering.
  (function rafLoop() {
    ensureButton();
    requestAnimationFrame(rafLoop);
  })();
})();
