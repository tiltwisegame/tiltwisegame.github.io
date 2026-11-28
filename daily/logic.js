/*
 * Tiltwise web daily: dates, streak, share text and store links. No DOM here, so Node tests can load it too
 * (window.TiltDaily in the browser, module.exports in Node).
 *
 * Mirrors the app: App/LevelRepository.swift (DailyCalendar), App/AppModel.swift (recordWin, .daily),
 * App/Share.swift (ShareText.daily) and Persistence/Progress.swift (DailyRecord).
 */
(function (root) {
  'use strict';

  var TIERS = ['Easy', 'Medium', 'Hard'];
  var EPOCH = Date.UTC(2026, 0, 1);
  var DAY_MS = 86400000;
  /** Where a shared result sends friends: this page, tagged so its App Store button can say it came from a share. */
  var SHARE_URL = 'https://tiltwisegame.github.io/daily/?ref=share';
  /** The same App Store campaign link as site/get.html, with its own `ct=` per source. */
  var STORE_PATH = 'apps.apple.com/app/apple-store/id6817270749?pt=129531525&ct=';
  /** The app's streak (1.8) counts a day once one daily is solved; all three is a Perfect day (App/Streak.swift). */
  var STREAK_NEEDS = 1;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // ---------------------------------------------------------------- dates (DailyCalendar)

  /** The player's local calendar day, always Gregorian (JS dates are), like DailyCalendar.today(). */
  function localDay(date) {
    date = date || new Date();
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  }

  function parts(ymd) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd));
    return m ? [+m[1], +m[2], +m[3]] : null;
  }

  /** Days since 2026-01-01: the seed of the day's puzzles. The app shows it + 1 as "Tiltwise Daily #N". */
  function dayNumber(ymd) {
    var p = parts(ymd);
    if (!p) return 0;
    return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - EPOCH) / DAY_MS);
  }

  function addDays(ymd, k) {
    var p = parts(ymd);
    if (!p) return ymd;
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + k));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  function previousDay(ymd) { return addDays(ymd, -1); }

  /** "Sat, Nov 28" */
  function label(ymd) {
    var p = parts(ymd);
    if (!p) return ymd;
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ', ' +
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p[1] - 1] + ' ' + p[2];
  }

  /** Milliseconds until the next local midnight (when new puzzles arrive). */
  function msToMidnight(now) {
    now = now || new Date();
    var next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    return Math.max(0, next - now);
  }

  // ---------------------------------------------------------------- save (DailyRecord + streak)

  function emptyRecord() {
    return { solved: [false, false, false], atPar: [false, false, false], moves: [0, 0, 0], progress: ['', '', ''],
             counted: false };
  }

  /** A clean, valid save from whatever was stored (or nothing). */
  function normalize(save) {
    var s = save && typeof save === 'object' ? save : {};
    var out = { v: 1, streak: Math.max(0, s.streak | 0), best: Math.max(0, s.best | 0),
                lastDay: typeof s.lastDay === 'string' ? s.lastDay : '', muted: !!s.muted, days: {} };
    var days = s.days && typeof s.days === 'object' ? s.days : {};
    Object.keys(days).forEach(function (d) {
      if (!parts(d)) return;
      var r = days[d] || {}, e = emptyRecord();
      for (var i = 0; i < 3; i++) {
        e.solved[i] = !!(r.solved && r.solved[i]);
        e.atPar[i] = !!(r.atPar && r.atPar[i]);
        e.moves[i] = Math.max(0, (r.moves && r.moves[i]) | 0);
        e.progress[i] = typeof (r.progress && r.progress[i]) === 'string' ? r.progress[i].replace(/[^URDL]/g, '') : '';
      }
      e.counted = !!r.counted;
      out.days[d] = e;
    });
    return out;
  }

  /** Keeps the last `keep` days (the streak itself is stored separately). */
  function prune(save, today, keep) {
    var cutoff = dayNumber(today) - (keep || 60);
    Object.keys(save.days).forEach(function (d) { if (dayNumber(d) < cutoff) delete save.days[d]; });
    return save;
  }

  function record(save, day) { return save.days[day] || (save.days[day] = emptyRecord()); }

  function solvedCount(rec) { return rec.solved.filter(Boolean).length; }
  function allSolved(rec) { return solvedCount(rec) === 3; }
  function golden(rec) { return rec.atPar[0] && rec.atPar[1] && rec.atPar[2]; }

  /**
   * A solve of tier `i` in `moves` tilts (AppModel.recordWin, case .daily). Best tilts are kept, "at par" sticks,
   * and the streak grows once per day when the day becomes complete. Returns true when the streak just counted.
   */
  function recordWin(save, day, i, moves, par) {
    var rec = record(save, day);
    rec.solved[i] = true;
    if (moves <= par) rec.atPar[i] = true;
    rec.moves[i] = rec.moves[i] === 0 ? moves : Math.min(rec.moves[i], moves);
    rec.progress[i] = '';
    if (solvedCount(rec) >= STREAK_NEEDS && !rec.counted) {
      rec.counted = true;
      if (save.lastDay === previousDay(day)) save.streak += 1;
      else if (save.lastDay !== day) save.streak = 1;
      save.lastDay = day;
      save.best = Math.max(save.best, save.streak);
      return true;
    }
    return false;
  }

  /** Still alive if the last complete day was today or yesterday (Progress.visibleStreak). */
  function visibleStreak(save, day) {
    return save.lastDay === day || save.lastDay === previousDay(day) ? save.streak : 0;
  }

  /** The line under the streak (DailyView.streakMessage). */
  function streakMessage(save, day) {
    var s = save.streak, last = save.lastDay;
    if (last === day) return s === 1 ? 'Streak started. See you tomorrow!' : s + ' days in a row. Lovely.';
    if (last === previousDay(day)) return 'Solve one to make it ' + (s + 1) + '!';
    if (s > 0) return 'A fresh start today. Every streak begins with one.';
    return 'Solve one puzzle to start a streak.';
  }

  // ---------------------------------------------------------------- share (ShareText.daily)

  /** "par 🎯" at par, "+N" over it. Par is the solver's minimum, so nobody goes under. */
  function versusPar(moves, par) { return moves <= par ? 'par 🎯' : '+' + (moves - par); }

  /**
   * Spoiler-free result, in the app's format: "Tiltwise Daily #N", one line per puzzle (🟩 at par, 🟨 solved,
   * ⬜ not yet) with tilts against par, the streak, then a link back to this page.
   */
  function shareText(number, rec, pars, streak, url) {
    var lines = ['Tiltwise Daily #' + number + (golden(rec) ? ' ✨' : '')];
    for (var i = 0; i < 3; i++) {
      var mark = rec.atPar[i] ? '🟩' : rec.solved[i] ? '🟨' : '⬜', m = rec.moves[i];
      lines.push(mark + ' ' + TIERS[i] + (rec.solved[i] && m > 0
        ? ' · ' + m + (m === 1 ? ' tilt' : ' tilts') + ' · ' + versusPar(m, pars[i]) : ''));
    }
    if (streak > 1) lines.push('🔥 ' + streak + '-day streak');
    lines.push('');
    lines.push('Can you beat it? ' + (url || SHARE_URL));
    return lines.join('\n');
  }

  // ---------------------------------------------------------------- App Store links (site/get.html)

  /** `ct=` for the App Store link: web_daily, or web_daily_<ref> when a link said where it came from. */
  function campaign(ref) {
    var r = String(ref || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
    return r ? 'web_daily_' + r : 'web_daily';
  }

  /** On iPhone, itms-apps:// opens the App Store app itself, even from in-app browsers (as get.html does). */
  function storeUrl(ct, ios) { return (ios ? 'itms-apps://' : 'https://') + STORE_PATH + ct + '&mt=8'; }

  var api = { TIERS: TIERS, SHARE_URL: SHARE_URL, STREAK_NEEDS: STREAK_NEEDS, localDay: localDay, dayNumber: dayNumber,
              addDays: addDays, previousDay: previousDay, label: label, msToMidnight: msToMidnight,
              emptyRecord: emptyRecord, normalize: normalize, prune: prune, record: record, solvedCount: solvedCount,
              allSolved: allSolved, golden: golden, recordWin: recordWin, visibleStreak: visibleStreak,
              streakMessage: streakMessage, versusPar: versusPar, shareText: shareText, campaign: campaign,
              storeUrl: storeUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TiltDaily = api;
})(typeof window !== 'undefined' ? window : this);
