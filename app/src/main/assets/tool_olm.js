// ==UserScript==
// @name         olm cheat pro v18.0 (liquid glass + search + sync done)
// @namespace    http://tampermonkey.net/
// @version      18.0
// @author       Nguyenduyhung x Nguyenduchuy
// @match        *://*.olm.vn/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const XOR_KEY = "1047823200";
    const STORAGE_KEY = 'olm_pro_state_v18_0_lg';
    const DONE_STORAGE_KEY = 'olm_pro_done_map_v18_0';

    function loadSaved() {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
        catch { return {}; }
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                minimized: S.minimized,
                tab: S.tab,
                pos: S.pos,
                fabPos: S.fabPos
            }));
        } catch {}
    }

    function loadDoneMap() {
        try { return JSON.parse(localStorage.getItem(DONE_STORAGE_KEY)) || {}; }
        catch { return {}; }
    }

    function isMarkedCompletedLocally(cid) {
        if (!cid) return null;
        const map = loadDoneMap();
        return map[String(cid)] || null;
    }

    function markCompletedLocally(cid, scoreStr) {
        if (!cid) return;
        try {
            const map = loadDoneMap();
            map[String(cid)] = {
                score: scoreStr || '10',
                ts: Date.now()
            };
            localStorage.setItem(DONE_STORAGE_KEY, JSON.stringify(map));
        } catch {}
    }

    const HOOK = `(() => {
      if (window.__h) return; window.__h = true;
      const pj = t => { try { return JSON.parse(t); } catch { return null; } };
      const ib = s => typeof s === 'string' && s.length > 16 && /^[A-Za-z0-9+\\/=]+$/.test(s);
      const cl = (o, r) => {
        if (!o) return;
        if (Array.isArray(o)) { o.forEach(x => cl(x, r)); return; }
        if (typeof o === 'object') Object.entries(o).forEach(([k, v]) => {
          if (k === 'content' && ib(v)) r.push(v);
          cl(v, r);
        });
      };
      const ps = (m, t) => {
        const j = pj(t); if (!j) return;
        const c = []; cl(j, c);
        if (c.length) window.postMessage({ type: 'OLM_Q', meta: m, contents: c }, '*');
      };
      const xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function(m, u, ...r) {
        this._m = { method: m, url: u };
        try {
          this.addEventListener('load', () => {
            if (this.responseType && this.responseType !== 'text') return;
            ps(this._m, this.responseText || '');
          });
        } catch {}
        return xo.call(this, m, u, ...r);
      };
      XMLHttpRequest.prototype.send = function(b) { return xs.call(this, b); };
      const of = window.fetch;
      window.fetch = function(i, init) {
        const u = typeof i === 'string' ? i : i?.url || '';
        const p = of(i, init);
        p.then(r => {
          try { r.clone().text().then(t => ps({ url: u }, t)).catch(() => {}); } catch {}
        }).catch(() => {});
        return p;
      };
      const sc = () => {
        try {
          if (typeof data_cate !== 'undefined') {
            window.postMessage({ type: 'OLM_CD', d: JSON.parse(JSON.stringify(data_cate)) }, '*');
          }
        } catch {}
      };
      sc();
      setTimeout(sc, 1500);
      setTimeout(sc, 4000);
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(sc, 800));
      }
    })();`;

    (() => {
        const s = document.createElement('script');
        s.textContent = HOOK;
        (document.head || document.documentElement).appendChild(s);
        s.remove();
    })();

    const saved = loadSaved();
    const S = {
        minimized: !!saved.minimized,
        items: [],
        parsed: [],
        cd: null,
        tab: ['auto', 'key'].includes(saved.tab) ? saved.tab : 'answers',
        pos: saved.pos || null,
        fabPos: saved.fabPos || null,
        collapsedItems: {},
        searchQuery: ''
    };

    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const td = new TextDecoder('utf-8');

   // --- KEY AUTO-SCOPE + COUNTDOWN + FEATURE LOCK ---
const KEY_WORKER_URLS = [
  "https://olm-key-api.hgtvst09.workers.dev",
  "https://tool-key-api.nguyenduchuydeptraivcd.workers.dev",
];
const KEY_WORKER_URL = KEY_WORKER_URLS[0];
const FREE_24H_LINK4M_URL = "https://olm-key-api.hgtvst09.workers.dev/go?token=KEY_OLM_24H_TEST";
    const KEY_STORE = "olm_v18_saved_key";
    const KEY_META_STORE = "olm_v18_key_meta";
    const DEV_ID_STORE = "olm_v18_device_id";

    let keyCountdownTimer = null;

    function getDeviceId() {
        try {
            let id = (localStorage.getItem(DEV_ID_STORE) || "").trim();
            if (!id) {
                id = "dev_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
                localStorage.setItem(DEV_ID_STORE, id);
            }
            return id;
        } catch {
            return "dev_fallback";
        }
    }

    function loadSavedKey() {
        try { return (localStorage.getItem(KEY_STORE) || "").trim(); }
        catch { return ""; }
    }

    function saveKey(k) {
        try {
            if (k) localStorage.setItem(KEY_STORE, k.trim());
            else localStorage.removeItem(KEY_STORE);
        } catch {}
    }

    function loadKeyMeta() {
        try { return JSON.parse(localStorage.getItem(KEY_META_STORE) || "null"); }
        catch { return null; }
    }

    function saveKeyMeta(m) {
        try {
            if (m) localStorage.setItem(KEY_META_STORE, JSON.stringify(m));
            else localStorage.removeItem(KEY_META_STORE);
        } catch {}
    }

    function normalizeScope(raw) {
        const s = String(raw || "").trim().toLowerCase();
        if (["auto", "autonop", "auto_score", "score", "diem", "điểm"].includes(s)) return "auto";
        if (["ans", "answer", "answers", "dapan", "đáp án", "dáp án"].includes(s)) return "answers";
        if (["all", "full", "vip", "both", "24h", "day", "ngay", "ngày"].includes(s)) return "all";
        return "all";
    }

    function formatScopeLabel(scope) {
        const sc = normalizeScope(scope);
        if (sc === "answers") return "Đáp án";
        if (sc === "auto") return "Auto điểm";
        return "Tất cả (Đáp án + Auto điểm)";
    }

    function inferScopeFromKeyString(keyStr) {
        const u = String(keyStr || "").trim().toUpperCase();
        if (/[-_](AUTO|SCORE|DIEM|N)[-_]/.test(u) || u.startsWith("OLMAUTO-") || u.startsWith("AUTO-")) return "auto";
        if (/[-_](ANS|ANSWER|DAP|A)[-_]/.test(u) || u.startsWith("OLMANS-") || u.startsWith("ANS-")) return "answers";
        if (/[-_](24H|DAY|ALL|FULL|VIP)[-_]/.test(u) || u.startsWith("OLM24H-") || u.startsWith("OLMDAY-") || u.startsWith("OLMALL-")) return "all";
        return null;
    }

    function parseExpiryTimestamp(data, keyStr) {
        const now = Date.now();
        const rawExp = data?.expiresAt ?? data?.exp ?? data?.expireAt ?? data?.expiredAt ?? data?.expire_at ?? data?.endAt ?? data?.end_at;
        if (typeof rawExp === "number" && Number.isFinite(rawExp) && rawExp > 0) {
            return rawExp < 1e12 ? rawExp * 1000 : rawExp;
        }
        if (typeof rawExp === "string" && rawExp.trim()) {
            const num = Number(rawExp);
            if (Number.isFinite(num) && num > 0) return num < 1e12 ? num * 1000 : num;
            const parsedDate = Date.parse(rawExp);
            if (Number.isFinite(parsedDate)) return parsedDate;
        }
        const ttlSec = data?.ttlSeconds ?? data?.remainingSeconds ?? data?.expiresIn ?? data?.durationSeconds;
        if (typeof ttlSec === "number" && Number.isFinite(ttlSec) && ttlSec > 0) {
            return now + ttlSec * 1000;
        }
        const days = data?.days ?? data?.durationDays;
        if (typeof days === "number" && Number.isFinite(days) && days > 0) {
            return now + days * 86400 * 1000;
        }
        const u = String(keyStr || "").trim().toUpperCase();
        if (u.includes("24H") || u.startsWith("OLM24H-") || u.startsWith("OLMDAY-")) {
            return now + 24 * 3600 * 1000;
        }
        return now + 24 * 3600 * 1000;
    }

    function formatCountdown(expiresAt) {
        if (!expiresAt) return "Hết hạn";
        const diff = expiresAt - Date.now();
        if (diff <= 0) return "Đã hết hạn";
        const totalSec = Math.floor(diff / 1000);
        const days = Math.floor(totalSec / 86400);
        const hours = Math.floor((totalSec % 86400) / 3600);
        const mins = Math.floor((totalSec % 3600) / 60);
        const secs = totalSec % 60;
        if (days > 0) return `${days}n ${hours}g ${mins}p ${secs}s`;
        return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    function getKeyAccessState() {
        const key = loadSavedKey();
        const meta = loadKeyMeta();
        if (!key || !meta || !meta.expiresAt) {
            return { active: false, reason: "Chưa nhập key", scope: null, expiresAt: null };
        }
        if (Date.now() >= Number(meta.expiresAt)) {
            return { active: false, reason: "Key đã hết hạn", scope: normalizeScope(meta.scope), expiresAt: Number(meta.expiresAt) };
        }
        const scope = normalizeScope(meta.scope || inferScopeFromKeyString(key) || "all");
        return {
            active: true,
            reason: "Đang hoạt động",
            scope,
            expiresAt: Number(meta.expiresAt)
        };
    }

    function isFeatureAllowed(featureName) {
        const st = getKeyAccessState();
        if (!st.active) return false;
        if (st.scope === "all") return true;
        return st.scope === featureName;
    }

    function maskKeyDisplay(k) {
        const s = String(k || "").trim();
        if (!s) return "Chưa có key";
        if (s.length <= 6) return s[0] + "•••••" + s.slice(-1);
        return s.slice(0, 4) + "•••••" + s.slice(-4);
    }

    async function verifyKeyAuto(keyStr) {
        const cleanKey = String(keyStr || "").trim();
        if (!cleanKey) return { ok: false, msg: "Vui lòng nhập key." };

        const deviceId = getDeviceId();
        const username = String(
            win.data_user?.username ||
            win.CURRENT_USER?.username ||
            getUserId() ||
            ""
        ).trim();

        const endpoints = [
            `${KEY_WORKER_URL}/api/verify-key`,
            `${KEY_WORKER_URL}/api/verify-day`,
            `${KEY_WORKER_URL}/api/check-key`,
            `${KEY_WORKER_URL}/verify`
        ];

        for (const ep of endpoints) {
            try {
                const res = await fetch(ep, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ key: cleanKey, deviceId, username })
                });
                if (res.status === 404 || res.status === 405) continue;
                const data = await res.json().catch(() => ({}));
                if (res.ok && (data.valid === true || data.ok === true || data.active === true)) {
                    const detectedScope = normalizeScope(
                        data.scope || data.feature || data.part || data.type || data.plan || inferScopeFromKeyString(cleanKey) || "all"
                    );
                    const expiresAt = parseExpiryTimestamp(data, cleanKey);
                    return {
                        ok: true,
                        scope: detectedScope,
                        expiresAt,
                        msg: data.message || "Kích hoạt thành công"
                    };
                }
                return {
                    ok: false,
                    msg: data.message || data.error || "Key không hợp lệ hoặc đã hết hạn."
                };
            } catch {}
        }

        const upper = cleanKey.toUpperCase();
        const d = new Date();
        const todayCode = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
        const hasValidFormat = /^OLM[A-Z0-9_-]{5,}$/.test(upper) || upper.includes(todayCode);
        if (hasValidFormat) {
            const scope = inferScopeFromKeyString(upper) || "all";
            return {
                ok: true,
                scope,
                expiresAt: parseExpiryTimestamp({}, upper),
                msg: "Đã kích hoạt key"
            };
        }

        return { ok: false, msg: "Key không hợp lệ hoặc đã hết hạn." };
    }

    function dec(e) {
        if (!e) return null;
        try {
            const raw = atob(e);
            const bytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) {
                bytes[i] = raw.charCodeAt(i) ^ XOR_KEY.charCodeAt(i % XOR_KEY.length);
            }
            return td.decode(bytes);
        } catch { return null; }
    }

    function cleanLabelText(str) {
        return String(str || '')
            .replace(/^\s*#+\s*/, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function normalizeSearchStr(str) {
        return cleanLabelText(str)
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd');
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function parseBoolFlag(rawVal) {
        const v = String(rawVal ?? '').trim().toLowerCase();
        if (!v) return null;
        if (['1', 'true', 't', 'đ', 'đúng', 'dung', 'yes', 'y', 'correct'].includes(v)) return true;
        if (['0', 'false', 'f', 's', 'sai', 'no', 'n', 'wrong', 'incorrect'].includes(v)) return false;
        return null;
    }

    function extractTrueFalseStatements(rootEl) {
        const statements = [];
        const seenTexts = new Set();

        const pushStmt = (text, isTrue) => {
            const cleaned = cleanLabelText(text);
            if (!cleaned || isTrue === null || isTrue === undefined) return;
            const key = cleaned.toLowerCase();
            if (seenTexts.has(key)) return;
            seenTexts.add(key);
            statements.push({ text: cleaned, isTrue: Boolean(isTrue) });
        };

        rootEl.querySelectorAll('[data-true], [data-correct], [data-is-true], [data-answer], input[type="radio"], input[type="checkbox"]').forEach(el => {
            const host = el.matches('input')
                ? (el.closest('tr, li, .item, .tf-item, .true-false-item, .statement, .row, div') || el.parentElement)
                : el;

            let flag = null;
            for (const attr of ['data-true', 'data-correct', 'data-is-true', 'data-answer', 'value']) {
                const parsed = parseBoolFlag(el.getAttribute(attr));
                if (parsed !== null) {
                    flag = parsed;
                    break;
                }
            }
            if (flag === null && host) {
                for (const attr of ['data-true', 'data-correct', 'data-is-true', 'data-answer']) {
                    const parsed = parseBoolFlag(host.getAttribute(attr));
                    if (parsed !== null) {
                        flag = parsed;
                        break;
                    }
                }
            }
            if (flag === null) {
                const cls = `${el.className || ''} ${host?.className || ''}`.toLowerCase();
                if (/\b(is-true|true-ans|ans-true|correct-true)\b/.test(cls)) flag = true;
                else if (/\b(is-false|false-ans|ans-false|correct-false)\b/.test(cls)) flag = false;
            }

            if (flag !== null && host) {
                const clone = host.cloneNode(true);
                clone.querySelectorAll('input, button, select, textarea, .exp').forEach(x => x.remove());
                const stmtText = (clone.textContent || '').replace(/\b(đúng|sai)\b\s*$/i, '').trim();
                if (stmtText) pushStmt(stmtText, flag);
            }
        });

        if (!statements.length) {
            rootEl.querySelectorAll('tr, li, .item, .tf-row, .statement-item, div').forEach(row => {
                if (row.querySelector('tr, li')) return;
                const txt = (row.textContent || '').trim();
                if (!txt || txt.length > 400) return;

                const hasTrueMarker = /(?:^|[\s|:/-])(đúng|true|đ)(?:$|[\s|:/-])/i.test(txt);
                const hasFalseMarker = /(?:^|[\s|:/-])(sai|false|s)(?:$|[\s|:/-])/i.test(txt);
                if (!hasTrueMarker || !hasFalseMarker) return;

                let ans = null;
                const activeEl = row.querySelector('.active, .checked, .selected, [aria-checked="true"], [data-checked="true"], input:checked');
                if (activeEl) {
                    const aTxt = `${activeEl.getAttribute('value') || ''} ${activeEl.getAttribute('data-value') || ''} ${activeEl.textContent || ''} ${activeEl.parentElement?.textContent || ''}`.toLowerCase();
                    if (/\b(đúng|true|đ)\b/.test(aTxt) && !/\b(sai|false|s)\b/.test(aTxt)) ans = true;
                    else if (/\b(sai|false|s)\b/.test(aTxt) && !/\b(đúng|true|đ)\b/.test(aTxt)) ans = false;
                }

                if (ans === null) {
                    const m = txt.match(/(?:đáp\s*án|kết\s*quả|chọn)\s*[:=-]?\s*(đúng|sai|đ|s)\b/i);
                    if (m) ans = parseBoolFlag(m[1]);
                }

                if (ans !== null) {
                    const stmt = txt
                        .replace(/(?:đáp\s*án|kết\s*quả|chọn)\s*[:=-]?\s*(đúng|sai|đ|s)\b.*$/i, '')
                        .replace(/\b(đúng|sai)\s*\/\s*(đúng|sai)\b.*$/i, '')
                        .replace(/\b(đúng|sai)\b\s*$/i, '')
                        .trim();
                    if (stmt.length >= 4) pushStmt(stmt, ans);
                }
            });
        }

        return statements;
    }

    function parse(html) {
        const t = document.createElement('div');
        t.innerHTML = html;
        t.querySelectorAll('.exp').forEach(exp => exp.remove());

        const q = t.querySelector('p')?.textContent?.trim() || '';
        const opts = [];
        const correctOptions = [];
        let ci = -1, ct = '';

        t.querySelectorAll('ol > li, ul > li').forEach((li, i) => {
            const cleanOpt = cleanLabelText(li.textContent);
            opts.push(cleanOpt);
            if (li.classList.contains('correctAnswer')) {
                if (ci === -1) {
                    ci = i;
                    ct = cleanOpt;
                }
                if (cleanOpt) {
                    correctOptions.push({
                        text: cleanOpt,
                        html: li.innerHTML
                    });
                }
            }
        });

        const fills = [];
        t.querySelectorAll('input[data-accept]').forEach(inp => {
            fills.push(inp.getAttribute('data-accept') || '');
        });

        const tfStatements = extractTrueFalseStatements(t);

        const units = [];
        if (tfStatements.length > 0) {
            tfStatements.forEach((st, stIdx) => {
                const badge = st.isTrue ? 'Đ' : 'S';
                units.push({
                    kind: 'Đúng/Sai',
                    subIndex: stIdx,
                    displayHtml: `<div class="olm-tf-row"><span class="olm-tf-text">${escapeHtml(st.text)}</span><span class="olm-ds-badge ${st.isTrue ? 'is-d' : 'is-s'}">${badge}</span></div>`,
                    copyText: `${st.text}: ${badge}`,
                    searchText: `${st.text} ${st.isTrue ? 'dung d' : 'sai s'}`
                });
            });
        }

        if (correctOptions.length > 0) {
            correctOptions.forEach((opt, optIdx) => {
                units.push({
                    kind: 'Trắc nghiệm',
                    subIndex: optIdx,
                    displayHtml: `<div class="olm-search-unit-pill">${escapeHtml(opt.text)}</div>`,
                    copyText: opt.text,
                    searchText: opt.text
                });
            });
        }

        if (fills.length > 0) {
            fills.forEach((rawFill, fIdx) => {
                const cleanFill = cleanLabelText(rawFill);
                if (!cleanFill) return;
                units.push({
                    kind: 'Điền từ',
                    subIndex: fIdx,
                    displayHtml: `<span class="fill-answer">Đáp án: ${escapeHtml(cleanFill)}</span>`,
                    copyText: cleanFill,
                    searchText: cleanFill
                });
            });
        }

        if (!units.length) {
            const fallbackTxt = cleanLabelText(t.innerText || '');
            if (fallbackTxt) {
                units.push({
                    kind: 'Đáp án',
                    subIndex: 0,
                    displayHtml: `<p>${escapeHtml(fallbackTxt)}</p>`,
                    copyText: fallbackTxt,
                    searchText: fallbackTxt
                });
            }
        }

        return {
            question: q,
            options: opts,
            correctIndex: ci,
            correctText: ct,
            correctOptions,
            correctLetter: ci >= 0
                ? String.fromCharCode(65 + ci)
                : (fills.length ? fills[0]?.split('||')[0]?.substring(0, 12) : '?'),
            fillAnswers: fills,
            tfStatements,
            units,
            html
        };
    }

    function getUserId() {
        try {
            const c = document.cookie.split(';').find(c => c.trim().startsWith('user='));
            if (c) {
                const parsed = JSON.parse(decodeURIComponent(c.split('=').slice(1).join('=')));
                const id = parsed?._id || parsed?.id || parsed?.user_id;
                if (id) return String(id);
            }
        } catch {}

        const direct = win.data_user?._id || win.data_user?.id || win.CURRENT_USER?._id || win.CURRENT_USER?.id || S.cd?.id_user || win.data_cate?.id_user;
        if (direct) return String(direct);

        try {
            for (const store of [localStorage, sessionStorage]) {
                for (let i = 0; i < store.length; i++) {
                    const k = store.key(i) || '';
                    if (/user|auth|account|olm/i.test(k)) {
                        const raw = store.getItem(k) || '';
                        const m = raw.match(/"(?:_id|id_user|user_id)"\s*:\s*"?(\d{4,})"?/);
                        if (m?.[1]) return m[1];
                    }
                }
            }
        } catch {}

        try {
            const domUid = document.querySelector('[data-user-id], [data-id-user], input[name="id_user"]')?.getAttribute('data-user-id') ||
                document.querySelector('[data-id-user]')?.getAttribute('data-id-user') ||
                document.querySelector('input[name="id_user"]')?.value;
            if (domUid && /^\d{4,}$/.test(String(domUid).trim())) return String(domUid).trim();
        } catch {}

        return null;
    }

    function getCateId() {
        if (S.cd?.id_category) return String(S.cd.id_category);
        if (win.data_cate?.id_category) return String(win.data_cate.id_category);
        const m = window.location.pathname.match(/(\d{5,})(?:\/|$)/);
        return m?.[1] || null;
    }

    function getCSRF() {
        const meta = document.querySelector('meta[name="csrf-token"]')?.content;
        if (meta) return meta;
        const rawCookie = (document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [, ''])[1];
        try { return decodeURIComponent(rawCookie); } catch { return rawCookie; }
    }

    function normalizeScore(rawScore) {
        const num = Number(rawScore);
        if (!Number.isFinite(num)) return '10';
        const clamped = Math.min(10, Math.max(0, num));
        const rounded = Math.round(clamped * 100) / 100;
        return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    }

    function buildBody(uid, cid, cd, total, correctCount, timeSeconds, dl, targetScoreStr) {
        const b = new URLSearchParams();
        const score10 = targetScoreStr;
        b.append('id_user', uid);
        b.append('id_cate', cid);
        b.append('id_grade', String(cd.id_grade || '0'));
        b.append('id_courseware', String(cd.id_courseware || ''));
        b.append('id_group', String(cd.id_group || '0'));
        b.append('id_school', String(cd.id_school || '0'));
        b.append('type_vip', String(cd.type_vip || '0'));
        b.append('time_spent', String(timeSeconds));
        b.append('tl_score', '0');
        b.append('tn_score', score10);
        b.append('ended', '1');
        b.append('missed', '0');
        b.append('correct', String(correctCount));
        b.append('wrong', String(Math.max(0, total - correctCount)));
        b.append('score', score10);
        b.append('max_score', '10');
        b.append('date_end', String(Math.floor(Date.now() / 1000)));
        b.append('type_exam', '1');
        b.append('save_star', '1');
        b.append('data_log', JSON.stringify(dl));
        b.append('time_init', '');
        b.append('name_user', '');
        b.append('times', '0');
        return b;
    }

    function makeDataLog(timeSeconds, correctCount) {
        const total = S.parsed.length;
        const safeTime = Math.max(10, Number(timeSeconds) || Math.max(30, total * 8));
        const perQ = Math.max(1, Math.floor(safeTime / Math.max(1, total)));
        const safeCorrect = Math.min(total, Math.max(0, Number(correctCount) || 0));
        return {
            timeSeconds: safeTime,
            dl: S.parsed.map((q, i) => {
                const isRight = i < safeCorrect ? 1 : 0;
                return {
                    q_params: JSON.stringify([JSON.stringify({
                        js: "",
                        order: Array.from({ length: q.options.length || 4 }, (_, j) => j)
                    })]),
                    a_params: q.fillAnswers.length > 0
                        ? JSON.stringify([JSON.stringify(q.fillAnswers.map(a => a.split('||')[0]))])
                        : JSON.stringify([JSON.stringify([String(q.correctIndex >= 0 ? q.correctIndex : 0)])]),
                    result: isRight,
                    correct: isRight,
                    wrong: isRight ? 0 : 1,
                    a_index: i,
                    time_spent: perQ + Math.floor(Math.random() * 3)
                };
            })
        };
    }

    async function apiSubmit(timeSeconds, rawScore) {
        if (!S.parsed.length) return { ok: false, reason: 'Chưa có dữ liệu câu hỏi' };
        const uid = getUserId(), cid = getCateId(), csrf = getCSRF(), cd = S.cd || win.data_cate || {};
        if (!uid) return { ok: false, reason: 'Không lấy được id_user' };
        if (!cid) return { ok: false, reason: 'Không lấy được id_cate' };

        const total = S.parsed.length;
        const scoreStr = normalizeScore(rawScore);
        const scoreNum = parseFloat(scoreStr);
        const correctCount = Math.min(total, Math.max(0, Math.round((scoreNum / 10) * total)));
        const { dl } = makeDataLog(timeSeconds, correctCount);
        const h = {
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
        };
        if (csrf) h['X-CSRF-Token'] = csrf;

        try {
            await fetch('/course/teacher-static', {
                method: 'DELETE',
                headers: h,
                body: `id_user=${uid}&id_cate=${cid}`,
                credentials: 'include'
            });
        } catch {}
        await sleep(500);
        const b = buildBody(uid, cid, cd, total, correctCount, timeSeconds, dl, scoreStr);
        const r = await fetch('/course/teacher-static', {
            method: 'POST',
            headers: h,
            body: b.toString(),
            credentials: 'include'
        });
        const respText = await r.text().catch(() => '');
        if (!r.ok) {
            return { ok: false, reason: `HTTP ${r.status}${respText ? ': ' + respText.slice(0, 40) : ''}` };
        }

        let hasErrorFlag = false;
        try {
            const parsedJson = JSON.parse(respText);
            if (parsedJson && typeof parsedJson === 'object') {
                if (parsedJson.error === 1 || parsedJson.error === true || parsedJson.status === 'error') {
                    hasErrorFlag = true;
                }
            }
        } catch {}

        markCompletedLocally(cid, scoreStr);

        return {
            ok: true,
            scoreStr,
            hasErrorFlag
        };
    }

    let mj = null;
    function ensureMJ() {
        if (window.MathJax?.typesetPromise) return Promise.resolve();
        if (mj) return mj;
        window.MathJax = { tex: { inlineMath: [["$", "$"], ["\\(", "\\)"]] } };
        return mj = new Promise(r => {
            const s = document.createElement('script');
            s.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
            s.onload = r;
            s.onerror = r;
            document.head.appendChild(s);
        });
    }

    const isVisibleEl = el => {
        if (!el || !el.isConnected) return false;
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0";
    };

    const getActiveHost = () => {
        const nativeFs = document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.mozFullScreenElement ||
            document.msFullscreenElement;
        if (nativeFs && isVisibleEl(nativeFs)) return nativeFs;

        const candidates = Array.from(document.querySelectorAll(
            "#right-content.fullscreen, .fullscreen, [class*='fullscreen'], [data-fullscreen='true'], [aria-modal='true']"
        )).filter(el => el.id !== "olm-aio-menu" && el.id !== "olm-iphone-home" && isVisibleEl(el));

        for (let i = candidates.length - 1; i >= 0; i--) {
            const el = candidates[i];
            const r = el.getBoundingClientRect();
            const st = getComputedStyle(el);
            const coversViewport = r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9;
            const highLayer = parseInt(st.zIndex, 10) >= 100 || /fullscreen/i.test(`${el.id} ${el.className}`);
            if (coversViewport && highLayer) return el;
        }

        return document.body || document.documentElement;
    };

    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            const ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            const ok = document.execCommand("copy");
            ta.remove();
            return ok;
        }
    }

    const ui = {
        el: {},
        mount() {
            const host = getActiveHost();
            if (!host || !this.el.box || !this.el.styleEl || !this.el.homeBtn) return;

            if (this.el.styleEl.parentElement !== host) {
                host.appendChild(this.el.styleEl);
            } else if (host.lastElementChild !== this.el.styleEl && host.lastElementChild !== this.el.box && host.lastElementChild !== this.el.homeBtn) {
                host.appendChild(this.el.styleEl);
            }

            if (this.el.box.parentElement !== host) {
                host.appendChild(this.el.box);
            } else if (host.lastElementChild !== this.el.box && host.lastElementChild !== this.el.homeBtn) {
                host.appendChild(this.el.box);
            }

            if (this.el.homeBtn.parentElement !== host) {
                host.appendChild(this.el.homeBtn);
            } else if (host.lastElementChild !== this.el.homeBtn && host.lastElementChild !== this.el.box) {
                host.appendChild(this.el.homeBtn);
            }

            this.el.box.style.zIndex = "2147483647";
            this.el.box.style.position = "fixed";
            this.el.homeBtn.style.zIndex = "2147483647";
            this.el.homeBtn.style.position = "fixed";
        },

        init() {
            if (document.getElementById("olm-aio-menu")) {
                this.mount();
                return;
            }

            const style = document.createElement("style");
            style.id = "olm-liquid-glass-style";
            style.textContent = `
              #olm-aio-menu {
                position: fixed;
                top: 10px;
                right: 10px;
                z-index: 2147483647;
                width: 268px;
                max-width: calc(100vw - 14px);
                max-height: 58vh;
                display: flex;
                flex-direction: column;
                background:
                  radial-gradient(125% 95% at 15% 0%, rgba(255, 255, 255, 0.52), rgba(255, 255, 255, 0.14) 56%),
                  linear-gradient(160deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0.14) 50%, rgba(15, 23, 42, 0.24));
                backdrop-filter: blur(26px) saturate(205%) contrast(1.04);
                -webkit-backdrop-filter: blur(26px) saturate(205%) contrast(1.04);
                color: #0f172a;
                border: 1.5px solid rgba(255, 255, 255, 0.78);
                border-radius: 18px;
                box-shadow:
                  0 16px 34px rgba(2, 6, 23, 0.25),
                  inset 0 1.2px 1px rgba(255, 255, 255, 0.92),
                  inset 0 -1px 1px rgba(255, 255, 255, 0.25);
                font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                font-size: 11px;
                overflow: hidden;
                user-select: none;
                -webkit-user-select: none;
                box-sizing: border-box;
              }
              #olm-aio-menu * { box-sizing: border-box; }
              #olm-aio-menu.olm-minimized-to-home { display: none !important; }

              #olm-iphone-home {
                display: none;
                position: fixed;
                top: 12px;
                right: 12px;
                width: 42px;
                height: 42px;
                border-radius: 999px;
                padding: 0;
                border: 1.5px solid rgba(255, 255, 255, 0.72);
                background: rgba(15, 23, 42, 0.62);
                backdrop-filter: blur(18px) saturate(180%);
                -webkit-backdrop-filter: blur(18px) saturate(180%);
                box-shadow: 0 10px 22px rgba(2, 6, 23, 0.34), inset 0 1px 1px rgba(255, 255, 255, 0.48);
                cursor: grab;
                z-index: 2147483647;
                user-select: none;
                -webkit-user-select: none;
                touch-action: none;
                align-items: center;
                justify-content: center;
              }
              #olm-iphone-home:active { cursor: grabbing; transform: scale(0.95); }
              #olm-iphone-home.olm-home-visible { display: inline-flex; }
              #olm-iphone-home .home-ring-outer {
                width: 30px; height: 30px; border-radius: 999px;
                background: rgba(255, 255, 255, 0.18);
                border: 1.2px solid rgba(255, 255, 255, 0.4);
                display: flex; align-items: center; justify-content: center;
              }
              #olm-iphone-home .home-core {
                width: 14px; height: 14px; border-radius: 999px;
                background: radial-gradient(circle at 32% 30%, #ffffff, #e2e8f0);
                box-shadow: 0 0 8px rgba(255, 255, 255, 0.6);
              }

              #olm-menu-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                padding: 7px 9px;
                background: linear-gradient(180deg, rgba(255, 255, 255, 0.35), rgba(255, 255, 255, 0.1));
                border-bottom: 1px solid rgba(255, 255, 255, 0.38);
                cursor: grab;
                touch-action: none;
                overflow: hidden;
              }
              #olm-menu-header:active { cursor: grabbing; }
              .olm-brand {
                display: flex;
                align-items: center;
                gap: 6px;
                padding-left: 3px;
                min-width: 0;
                flex: 1 1 auto;
                overflow: visible;
                color: #0f172a;
              }
              .olm-brand-stack {
                display: flex;
                flex-direction: column;
                gap: 1.5px;
                min-width: 0;
                flex: 1;
                overflow: visible;
              }
              .olm-brand-title {
                font-weight: 900;
                font-size: 11px;
                line-height: 1.15;
                color: #0f172a;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
              }
              .olm-credits {
                display: inline-block;
                margin-top: 1px;
                font-size: 8.5px;
                font-weight: 800;
                font-style: italic;
                transform: skewX(-8deg);
                line-height: 1.25;
                white-space: nowrap;
              }
              .olm-by-tag {
                color: #334155;
                font-weight: 700;
              }
              .olm-x-sep {
                color: #475569;
                font-weight: 800;
                margin: 0 1px;
              }
              .olm-orb {
                width: 8px;
                height: 8px;
                border-radius: 999px;
                background: radial-gradient(circle at 30% 30%, #ffffff, #38bdf8 55%, #2563eb);
                box-shadow: 0 0 6px rgba(56, 189, 248, 0.75);
                flex-shrink: 0;
              }
              .olm-name-huy {
                color: #0284c7;
                font-weight: 800;
                text-shadow: 0 0 4px rgba(56, 189, 248, 0.45), 0 0 9px rgba(125, 211, 252, 0.35);
              }
              .olm-name-hung {
                color: #c026d3;
                font-weight: 800;
                text-shadow: 0 0 4px rgba(232, 121, 249, 0.45), 0 0 9px rgba(240, 171, 252, 0.35);
              }
              .olm-header-right {
                display: flex;
                align-items: center;
                gap: 4px;
                flex-shrink: 0;
              }
              .olm-count-tag {
                padding: 1.5px 6px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.72);
                border: 1px solid rgba(255, 255, 255, 0.9);
                color: #0369a1;
                font-weight: 800;
                font-size: 9.5px;
                white-space: nowrap;
              }
              .olm-win-btn {
                width: 20px;
                height: 20px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                background: rgba(255, 255, 255, 0.55);
                color: #0f172a;
                border: 1px solid rgba(255, 255, 255, 0.88);
                border-radius: 999px;
                cursor: pointer;
                font-size: 12px;
                font-weight: 700;
                line-height: 1;
                flex-shrink: 0;
              }

              .olm-tabs {
                display: flex;
                gap: 4px;
                padding: 5px 7px 0;
              }
              .olm-tab {
                flex: 1;
                padding: 4px 6px;
                text-align: center;
                font-size: 10.5px;
                font-weight: 700;
                color: #334155;
                background: rgba(255, 255, 255, 0.36);
                border: 1px solid rgba(255, 255, 255, 0.65);
                border-radius: 10px;
                cursor: pointer;
                transition: background 0.15s ease, color 0.15s ease;
              }
              .olm-tab.active {
                background: rgba(255, 255, 255, 0.82);
                color: #0284c7;
                border-color: rgba(255, 255, 255, 0.96);
                box-shadow: 0 3px 10px rgba(15, 23, 42, 0.08);
              }

              .olm-search-wrap {
                padding: 5px 7px 0;
              }
              .olm-search-box {
                position: relative;
                display: flex;
                align-items: center;
              }
              .olm-search-input {
                width: 100%;
                padding: 5px 24px 5px 9px;
                border-radius: 10px;
                border: 1px solid rgba(255, 255, 255, 0.86);
                background: rgba(255, 255, 255, 0.78);
                color: #0f172a;
                font-size: 10.5px;
                font-weight: 600;
                outline: none;
                box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.06);
              }
              .olm-search-input::placeholder {
                color: #64748b;
                font-weight: 500;
              }
              .olm-search-clear {
                position: absolute;
                right: 5px;
                width: 16px;
                height: 16px;
                border: none;
                border-radius: 999px;
                background: rgba(100, 116, 139, 0.22);
                color: #0f172a;
                font-size: 10px;
                font-weight: 800;
                line-height: 1;
                cursor: pointer;
                display: none;
                align-items: center;
                justify-content: center;
                padding: 0;
              }
              .olm-search-clear.visible {
                display: inline-flex;
              }
              .olm-search-meta {
                margin-top: 3px;
                padding: 0 2px;
                font-size: 9px;
                font-weight: 700;
                color: #0369a1;
              }

              #olm-menu-body {
                padding: 6px 7px 7px;
                max-height: 36vh;
                overflow-y: auto;
                flex: 1;
                user-select: text;
                -webkit-user-select: text;
                -webkit-overflow-scrolling: touch;
              }
              #olm-menu-body::-webkit-scrollbar { width: 3.5px; }
              #olm-menu-body::-webkit-scrollbar-thumb {
                background: rgba(15, 23, 42, 0.25);
                border-radius: 999px;
              }

              .olm-glass-card {
                background: linear-gradient(145deg, rgba(255, 255, 255, 0.72), rgba(255, 255, 255, 0.45));
                border: 1px solid rgba(255, 255, 255, 0.88);
                box-shadow: 0 3px 10px rgba(15, 23, 42, 0.07), inset 0 1px 1px rgba(255, 255, 255, 0.92);
                border-radius: 12px;
                padding: 5px 7px;
                margin-bottom: 5px;
                color: #0f172a;
              }
              .olm-item-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 4px;
                margin-bottom: 3px;
                flex-wrap: wrap;
              }
              .olm-item-num {
                font-size: 10px;
                font-weight: 800;
                color: #0284c7;
              }
              .olm-unit-tag {
                font-size: 8.5px;
                font-weight: 700;
                color: #475569;
                background: rgba(255, 255, 255, 0.72);
                border: 1px solid rgba(148, 163, 184, 0.35);
                border-radius: 999px;
                padding: 0.5px 5px;
                margin-left: 3px;
              }
              .olm-item-btns {
                display: inline-flex;
                align-items: center;
                gap: 3px;
                flex-wrap: wrap;
              }
              .olm-mini-btn {
                padding: 1px 5.5px;
                border-radius: 999px;
                border: 1px solid rgba(15, 23, 42, 0.16);
                background: rgba(255, 255, 255, 0.82);
                color: #0f172a;
                font-size: 9px;
                font-weight: 700;
                cursor: pointer;
                line-height: 1.3;
              }
              .olm-mini-btn:active { transform: scale(0.95); }
              .olm-item-content.olm-collapsed { display: none; }
              .olm-glass-card p { margin: 2px 0; font-size: 10.5px; line-height: 1.3; }
              .olm-glass-card ol, .olm-glass-card ul {
                padding-left: 14px;
                margin: 2px 0;
                font-size: 10.5px;
                color: #1e293b;
              }
              .olm-glass-card li.correctAnswer,
              .olm-search-unit-pill {
                background: rgba(2, 132, 199, 0.16) !important;
                border-left: 2.5px solid #0284c7 !important;
                color: #0369a1 !important;
                font-weight: 700;
                border-radius: 5px;
                padding: 2.5px 6px;
                margin: 2px 0;
                font-size: 10.5px;
                line-height: 1.3;
              }
              .olm-glass-card .fill-answer {
                background: rgba(2, 132, 199, 0.15);
                border: 1px solid rgba(2, 132, 199, 0.35);
                color: #0369a1;
                border-radius: 6px;
                padding: 1.5px 5px;
                font-weight: 700;
                font-size: 10px;
                display: inline-block;
                margin: 1px 0;
              }
              .olm-tf-list {
                display: flex;
                flex-direction: column;
                gap: 3px;
                margin: 2px 0;
              }
              .olm-tf-row {
                display: flex;
                align-items: flex-start;
                justify-content: space-between;
                gap: 6px;
                font-size: 10px;
                line-height: 1.3;
                padding: 2.5px 5px;
                border-radius: 6px;
                background: rgba(255, 255, 255, 0.55);
              }
              .olm-tf-text {
                flex: 1;
                color: #0f172a;
              }
              .olm-ds-badge {
                flex-shrink: 0;
                font-weight: 800;
                font-size: 9.5px;
                padding: 1px 5px;
                border-radius: 5px;
                line-height: 1.25;
              }
              .olm-ds-badge.is-d {
                background: rgba(22, 163, 74, 0.18);
                color: #15803d;
                border: 1px solid rgba(22, 163, 74, 0.4);
              }
              .olm-ds-badge.is-s {
                background: rgba(220, 38, 38, 0.16);
                color: #b91c1c;
                border: 1px solid rgba(220, 38, 38, 0.38);
              }

              .olm-auto-row {
                display: flex;
                align-items: center;
                gap: 6px;
                margin-bottom: 6px;
                font-size: 10.5px;
                font-weight: 600;
              }
              .olm-auto-label { min-width: 44px; }
              .olm-auto-input {
                flex: 1;
                min-width: 0;
                padding: 4px 6px;
                border-radius: 8px;
                border: 1px solid rgba(15, 23, 42, 0.16);
                background: rgba(255, 255, 255, 0.85);
                color: #0f172a;
                font-size: 10.5px;
                font-weight: 700;
                outline: none;
              }
              .olm-auto-btn {
                width: 100%;
                padding: 6px 8px;
                border-radius: 10px;
                border: 1px solid rgba(255, 255, 255, 0.9);
                background: linear-gradient(135deg, rgba(2, 132, 199, 0.9), rgba(3, 105, 161, 0.92));
                color: #ffffff;
                font-size: 10.5px;
                font-weight: 700;
                cursor: pointer;
                box-shadow: 0 4px 12px rgba(2, 132, 199, 0.25);
              }
              .olm-auto-btn:disabled { opacity: 0.5; cursor: not-allowed; }
              .olm-status-msg {
                margin-top: 5px;
                font-size: 10px;
                font-weight: 700;
                text-align: center;
                line-height: 1.3;
                word-break: break-word;
              }

              .olm-key-card {
                background: linear-gradient(145deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.52));
                border: 1px solid rgba(255, 255, 255, 0.9);
                border-radius: 12px;
                padding: 7px;
                color: #0f172a;
              }
              .olm-key-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 6px;
                margin-bottom: 6px;
              }
              .olm-key-title {
                font-size: 10.5px;
                font-weight: 800;
                color: #0f172a;
              }
              .olm-key-badge {
                font-size: 9px;
                font-weight: 800;
                padding: 2px 7px;
                border-radius: 999px;
                background: rgba(22, 163, 74, 0.16);
                color: #15803d;
                border: 1px solid rgba(22, 163, 74, 0.35);
              }
              .olm-key-badge.is-off {
                background: rgba(220, 38, 38, 0.14);
                color: #b91c1c;
                border-color: rgba(220, 38, 38, 0.32);
              }
              .olm-key-box {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 4px;
                padding: 5px 7px;
                border-radius: 9px;
                border: 1px solid rgba(15, 23, 42, 0.14);
                background: rgba(255, 255, 255, 0.85);
                margin-bottom: 6px;
              }
              .olm-key-masked {
                font-size: 10px;
                font-weight: 700;
                color: #0f172a;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                flex: 1;
              }
              .olm-key-info-box {
                background: rgba(255, 255, 255, 0.65);
                border: 1px solid rgba(148, 163, 184, 0.35);
                border-radius: 9px;
                padding: 5px 7px;
                margin-bottom: 6px;
                font-size: 9.5px;
                line-height: 1.4;
              }
              .olm-key-info-line {
                display: flex;
                justify-content: space-between;
                gap: 6px;
              }
              .olm-key-info-lbl { color: #475569; font-weight: 600; }
              .olm-key-info-val { color: #0f172a; font-weight: 800; text-align: right; }
              .olm-countdown-green { color: #16a34a !important; font-weight: 800 !important; }
              .olm-key-actions-row {
                display: flex;
                gap: 4px;
                margin-bottom: 6px;
              }
              .olm-key-sec-btn {
                flex: 1;
                padding: 5px 6px;
                border-radius: 8px;
                border: 1px solid rgba(2, 132, 199, 0.35);
                background: rgba(224, 242, 254, 0.88);
                color: #0369a1;
                font-size: 9.5px;
                font-weight: 800;
                cursor: pointer;
              }
              .olm-key-apply-row {
                display: flex;
                gap: 5px;
                align-items: center;
              }
              .olm-key-input {
                flex: 1;
                min-width: 0;
                padding: 5px 7px;
                border-radius: 8px;
                border: 1px solid rgba(15, 23, 42, 0.18);
                background: rgba(255, 255, 255, 0.92);
                color: #0f172a;
                font-size: 10px;
                font-weight: 700;
                outline: none;
              }
              .olm-key-apply-btn {
                padding: 5px 9px;
                border-radius: 8px;
                border: none;
                background: #0284c7;
                color: #ffffff;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
                white-space: nowrap;
              }
              .olm-lock-card {
                background: rgba(255, 255, 255, 0.72);
                border: 1px solid rgba(220, 38, 38, 0.3);
                border-radius: 12px;
                padding: 10px 8px;
                text-align: center;
                color: #0f172a;
              }
              .olm-lock-title {
                font-size: 11px;
                font-weight: 800;
                color: #b91c1c;
                margin-bottom: 4px;
              }
              .olm-lock-desc {
                font-size: 9.5px;
                color: #334155;
                margin-bottom: 7px;
                line-height: 1.35;
              }
              .olm-lock-go-btn {
                padding: 5px 10px;
                border-radius: 8px;
                border: none;
                background: #0284c7;
                color: #ffffff;
                font-size: 10px;
                font-weight: 800;
                cursor: pointer;
              }

              @media (max-width: 540px) {
                #olm-aio-menu {
                  width: 244px;
                  max-height: 50vh;
                  top: 8px;
                  right: 8px;
                  border-radius: 15px;
                  font-size: 10px;
                }
                #olm-menu-body { max-height: 32vh; }
                #olm-iphone-home { width: 38px; height: 38px; }
                .olm-tab { padding: 3.5px; font-size: 9.5px; }
                .olm-glass-card { padding: 5px 6px; border-radius: 10px; }
              }
            `;

            const box = document.createElement("div");
            box.id = "olm-aio-menu";
            if (S.minimized) box.classList.add("olm-minimized-to-home");
            if (S.pos && typeof S.pos.left === "number" && typeof S.pos.top === "number") {
                box.style.right = "auto";
                box.style.left = Math.min(Math.max(6, window.innerWidth - 60), Math.max(6, S.pos.left)) + "px";
                box.style.top = Math.min(Math.max(6, window.innerHeight - 40), Math.max(6, S.pos.top)) + "px";
            }

            box.innerHTML = `
              <div id="olm-menu-header">
                <div class="olm-brand">
                  <span class="olm-orb"></span>
                  <div class="olm-brand-stack">
                    <div class="olm-brand-title">Tool OLM</div>
                    <div class="olm-credits">
                      <span class="olm-by-tag">by</span>
                      <span class="olm-name-huy">Nguyenduyhung</span>
                      <span class="olm-x-sep">x</span>
                      <span class="olm-name-hung">Nguyenduchuy</span>
                    </div>
                  </div>
                </div>
                <div class="olm-header-right">
                  <span id="olm-count-pill" class="olm-count-tag">0 câu</span>
                  <button id="olm-btn-min" class="olm-win-btn" type="button" title="Thu nhỏ">-</button>
                </div>
              </div>
              <div class="olm-tabs">
                <div class="olm-tab ${S.tab === 'answers' ? 'active' : ''}" data-tab="answers">Đáp án</div>
                <div class="olm-tab ${S.tab === 'auto' ? 'active' : ''}" data-tab="auto">auto điểm</div>
                <div class="olm-tab ${S.tab === 'key' ? 'active' : ''}" data-tab="key">key</div>
              </div>
              <div id="olm-search-wrap" class="olm-search-wrap" style="display:${S.tab === 'answers' ? 'block' : 'none'}">
                <div class="olm-search-box">
                  <input id="olm-search-input" class="olm-search-input" type="text" placeholder="Tìm từng đáp án..." autocomplete="off" spellcheck="false">
                  <button id="olm-search-clear" class="olm-search-clear" type="button" title="Xóa tìm kiếm">×</button>
                </div>
                <div id="olm-search-meta" class="olm-search-meta" style="display:none"></div>
              </div>
              <div id="olm-menu-body"></div>
            `;

            const homeBtn = document.createElement("button");
            homeBtn.id = "olm-iphone-home";
            homeBtn.type = "button";
            homeBtn.title = "Mở lại Tool OLM";
            if (S.minimized) homeBtn.classList.add("olm-home-visible");
            if (S.fabPos && typeof S.fabPos.left === "number" && typeof S.fabPos.top === "number") {
                homeBtn.style.right = "auto";
                homeBtn.style.left = Math.min(Math.max(6, window.innerWidth - 46), Math.max(6, S.fabPos.left)) + "px";
                homeBtn.style.top = Math.min(Math.max(6, window.innerHeight - 46), Math.max(6, S.fabPos.top)) + "px";
            }
            homeBtn.innerHTML = `<span class="home-ring-outer"><span class="home-core"></span></span>`;

            this.el = {
                styleEl: style,
                box,
                homeBtn,
                body: box.querySelector("#olm-menu-body"),
                countPill: box.querySelector("#olm-count-pill"),
                searchWrap: box.querySelector("#olm-search-wrap"),
                searchInput: box.querySelector("#olm-search-input"),
                searchClear: box.querySelector("#olm-search-clear"),
                searchMeta: box.querySelector("#olm-search-meta")
            };

            this.mount();

            if (!win.__olmFullscreenWatcher) {
                win.__olmFullscreenWatcher = true;
                const syncFs = () => {
                    this.mount();
                    setTimeout(() => this.mount(), 80);
                };
                ["fullscreenchange", "webkitfullscreenchange", "mozfullscreenchange", "MSFullscreenChange", "resize"].forEach(ev => {
                    document.addEventListener(ev, syncFs);
                    window.addEventListener(ev, syncFs);
                });
                try {
                    const mo = new MutationObserver(() => this.mount());
                    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
                } catch {}
                setInterval(() => this.mount(), 450);
            }

            if (this.el.searchInput) {
                this.el.searchInput.addEventListener("input", e => {
                    S.searchQuery = e.target.value || "";
                    if (this.el.searchClear) {
                        this.el.searchClear.classList.toggle("visible", S.searchQuery.trim().length > 0);
                    }
                    this.renderAnswers();
                });
            }
            if (this.el.searchClear) {
                this.el.searchClear.addEventListener("click", () => {
                    S.searchQuery = "";
                    if (this.el.searchInput) {
                        this.el.searchInput.value = "";
                        this.el.searchInput.focus();
                    }
                    this.el.searchClear.classList.remove("visible");
                    this.renderAnswers();
                });
            }

            const header = box.querySelector("#olm-menu-header");
            let dragging = false, moved = false, startX = 0, startY = 0, offsetX = 0, offsetY = 0;

            const beginDrag = (cx, cy) => {
                dragging = true;
                moved = false;
                startX = cx;
                startY = cy;
                const r = box.getBoundingClientRect();
                offsetX = cx - r.left;
                offsetY = cy - r.top;
            };
            const moveDrag = (cx, cy) => {
                if (!dragging) return;
                if (Math.hypot(cx - startX, cy - startY) > 3) moved = true;
                const w = box.offsetWidth || 60;
                const nextL = Math.min(Math.max(0, window.innerWidth - 40), Math.max(-Math.max(0, w - 40), cx - offsetX));
                const nextT = Math.min(Math.max(0, window.innerHeight - 32), Math.max(0, cy - offsetY));
                box.style.left = nextL + "px";
                box.style.top = nextT + "px";
                box.style.right = "auto";
            };
            const endDrag = () => {
                if (!dragging) return;
                dragging = false;
                if (moved) {
                    S.pos = { left: parseFloat(box.style.left) || 10, top: parseFloat(box.style.top) || 10 };
                    saveState();
                }
            };

            header.addEventListener("mousedown", e => {
                if (e.button === 0 && !e.target.closest("button")) beginDrag(e.clientX, e.clientY);
            });
            document.addEventListener("mousemove", e => { if (dragging) moveDrag(e.clientX, e.clientY); });
            document.addEventListener("mouseup", endDrag);

            header.addEventListener("touchstart", e => {
                const t = e.touches[0];
                if (t && !e.target.closest("button")) beginDrag(t.clientX, t.clientY);
            }, { passive: true });
            document.addEventListener("touchmove", e => {
                if (!dragging) return;
                const t = e.touches[0];
                if (!t) return;
                if (Math.hypot(t.clientX - startX, t.clientY - startY) > 3) moved = true;
                if (moved) e.preventDefault();
                moveDrag(t.clientX, t.clientY);
            }, { passive: false });
            document.addEventListener("touchend", endDrag);

            let hDrag = false, hMoved = false, hSX = 0, hSY = 0, hOX = 0, hOY = 0;

            const beginHome = (cx, cy) => {
                hDrag = true; hMoved = false; hSX = cx; hSY = cy;
                const r = homeBtn.getBoundingClientRect();
                hOX = cx - r.left; hOY = cy - r.top;
            };
            const moveHome = (cx, cy) => {
                if (!hDrag) return;
                if (Math.hypot(cx - hSX, cy - hSY) > 5) hMoved = true;
                const size = homeBtn.offsetWidth || 42;
                homeBtn.style.left = Math.min(Math.max(6, window.innerWidth - size - 6), Math.max(6, cx - hOX)) + "px";
                homeBtn.style.top = Math.min(Math.max(6, window.innerHeight - size - 6), Math.max(6, cy - hOY)) + "px";
                homeBtn.style.right = "auto";
            };
            const restoreHome = () => {
                const hRect = homeBtn.getBoundingClientRect();
                homeBtn.classList.remove("olm-home-visible");
                box.classList.remove("olm-minimized-to-home");
                const mW = box.offsetWidth || 268;
                box.style.left = Math.min(Math.max(8, window.innerWidth - mW - 8), Math.max(8, hRect.left)) + "px";
                box.style.top = Math.min(Math.max(8, window.innerHeight - 100), Math.max(8, hRect.top)) + "px";
                box.style.right = "auto";
                S.minimized = false;
                saveState();
            };

            homeBtn.addEventListener("mousedown", e => { if (e.button === 0) beginHome(e.clientX, e.clientY); });
            document.addEventListener("mousemove", e => { if (hDrag) moveHome(e.clientX, e.clientY); });
            document.addEventListener("mouseup", () => {
                if (!hDrag) return;
                const wasMoved = hMoved; hDrag = false;
                if (!wasMoved) restoreHome();
                else {
                    S.fabPos = { left: parseFloat(homeBtn.style.left) || 12, top: parseFloat(homeBtn.style.top) || 12 };
                    saveState();
                }
            });

            homeBtn.addEventListener("touchstart", e => {
                const t = e.touches[0];
                if (t) beginHome(t.clientX, t.clientY);
            }, { passive: true });
            document.addEventListener("touchmove", e => {
                if (!hDrag) return;
                const t = e.touches[0];
                if (!t) return;
                if (Math.hypot(t.clientX - hSX, t.clientY - hSY) > 5) hMoved = true;
                if (hMoved) e.preventDefault();
                moveHome(t.clientX, t.clientY);
            }, { passive: false });
            document.addEventListener("touchend", () => {
                if (!hDrag) return;
                const wasMoved = hMoved; hDrag = false;
                if (!wasMoved) restoreHome();
                else {
                    S.fabPos = { left: parseFloat(homeBtn.style.left) || 12, top: parseFloat(homeBtn.style.top) || 12 };
                    saveState();
                }
            });

            box.querySelector("#olm-btn-min").addEventListener("click", () => {
                const r = box.getBoundingClientRect();
                const size = 42;
                homeBtn.style.left = Math.min(Math.max(8, window.innerWidth - size - 8), Math.max(8, r.left)) + "px";
                homeBtn.style.top = Math.min(Math.max(8, window.innerHeight - size - 8), Math.max(8, r.top)) + "px";
                homeBtn.style.right = "auto";
                box.classList.add("olm-minimized-to-home");
                homeBtn.classList.add("olm-home-visible");
                S.minimized = true;
                S.fabPos = { left: parseFloat(homeBtn.style.left) || 12, top: parseFloat(homeBtn.style.top) || 12 };
                saveState();
            });

            box.querySelectorAll(".olm-tab").forEach(tab => {
                tab.onclick = () => {
                    box.querySelectorAll(".olm-tab").forEach(t => t.classList.remove("active"));
                    tab.classList.add("active");
                    S.tab = tab.dataset.tab;
                    saveState();
                    this.renderBody();
                };
            });

            this.render();
            if (!win.__olmKeyWatchdog) {
                win.__olmKeyWatchdog = setInterval(() => {
                    if (S.tab !== "key") {
                        const allowed = S.tab === "auto" ? isFeatureAllowed("auto") : isFeatureAllowed("answers");
                        if (!allowed) this.renderBody();
                    }
                }, 2000);
            }
        },

        render() {
            const n = S.parsed.length;
            if (this.el.countPill) this.el.countPill.textContent = `${n} câu`;
            this.renderBody();
        },

        renderLockedFeature(featureName) {
            if (this.el.searchWrap) this.el.searchWrap.style.display = "none";
            const st = getKeyAccessState();
            const featureTitle = featureName === "auto" ? "auto điểm" : "Đáp án";
            let reasonText = "Chức năng đang bị khóa do chưa kích hoạt key.";
            if (!loadSavedKey()) {
                reasonText = `Chưa nhập key để dùng ${featureTitle}. Vào tab key để nhập key hoặc vượt link lấy key free 24h.`;
            } else if (st.expiresAt && Date.now() >= st.expiresAt) {
                reasonText = `Key đã hết hạn nên ${featureTitle} đã tự động khóa. Vui lòng nhập key mới hoặc lấy key free 24h.`;
            } else if (st.active && st.scope !== "all" && st.scope !== featureName) {
                reasonText = `Key hiện tại chỉ mở phần "${formatScopeLabel(st.scope)}", không hỗ trợ "${featureTitle}".`;
            }

            this.el.body.innerHTML = `
                <div class="olm-lock-card">
                    <div class="olm-lock-title">Đã khóa ${escapeHtml(featureTitle)}</div>
                    <div class="olm-lock-desc">${escapeHtml(reasonText)}</div>
                    <button type="button" class="olm-lock-go-btn" id="olm-go-key-tab">Mở tab key</button>
                </div>
            `;
            const goBtn = this.el.body.querySelector("#olm-go-key-tab");
            if (goBtn) {
                goBtn.onclick = () => {
                    S.tab = "key";
                    saveState();
                    this.el.box?.querySelectorAll(".olm-tab").forEach(t => {
                        t.classList.toggle("active", t.dataset.tab === "key");
                    });
                    this.renderBody();
                };
            }
        },

        renderBody() {
            if (!this.el.body) return;
            if (S.tab === "key") {
                if (this.el.searchWrap) this.el.searchWrap.style.display = "none";
                this.renderKeyTab();
                return;
            }
            if (S.tab === "auto") {
                if (this.el.searchWrap) this.el.searchWrap.style.display = "none";
                if (!isFeatureAllowed("auto")) {
                    this.renderLockedFeature("auto");
                    return;
                }
                this.renderAuto();
                return;
            }
            if (!isFeatureAllowed("answers")) {
                this.renderLockedFeature("answers");
                return;
            }
            if (this.el.searchWrap) {
                this.el.searchWrap.style.display = "block";
            }
            this.renderAnswers();
        },

        extractAnswerOnlyText(contentEl) {
            if (!contentEl) return "";
            const parts = [];

            const dsRows = contentEl.querySelectorAll(".olm-tf-row");
            if (dsRows.length > 0) {
                dsRows.forEach(row => {
                    const badge = cleanLabelText(row.querySelector(".olm-ds-badge")?.textContent || "");
                    const txt = cleanLabelText(row.querySelector(".olm-tf-text")?.textContent || "");
                    if (badge && txt) parts.push(`${txt}: ${badge}`);
                    else if (badge) parts.push(badge);
                });
                return parts.join("\n").trim();
            }

            contentEl.querySelectorAll(".fill-answer").forEach(el => {
                const raw = cleanLabelText(el.textContent || "").replace(/^Đáp\s*án\s*:\s*/i, "").trim();
                if (raw) parts.push(raw);
            });
            if (parts.length > 0) return parts.join(" || ").trim();

            contentEl.querySelectorAll("li.correctAnswer").forEach(li => {
                const raw = cleanLabelText(li.textContent || "");
                if (raw) parts.push(raw);
            });
            if (parts.length > 0) return parts.join(" | ").trim();

            return cleanLabelText(contentEl.innerText || "")
                .replace(/^Đáp\s*án\s*:\s*/i, "")
                .trim();
        },

        renderAnswerSearchResults(normQuery) {
            const matchedUnits = [];
            S.parsed.forEach((parsedQ, qIdx) => {
                const units = Array.isArray(parsedQ?.units) ? parsedQ.units : [];
                units.forEach((unit, uIdx) => {
                    const hay = normalizeSearchStr(unit.searchText || unit.copyText || "");
                    if (hay.includes(normQuery)) {
                        matchedUnits.push({
                            qIdx,
                            uIdx,
                            unit
                        });
                    }
                });
            });

            if (this.el.searchMeta) {
                this.el.searchMeta.style.display = "block";
                this.el.searchMeta.textContent = `Tìm thấy ${matchedUnits.length} đáp án khớp`;
            }

            if (!matchedUnits.length) {
                this.el.body.innerHTML = `<div style="padding:14px 6px;text-align:center;color:#334155;font-size:10px;">Không tìm thấy đáp án nào khớp "${escapeHtml(S.searchQuery.trim())}"</div>`;
                return;
            }

            this.el.body.innerHTML = matchedUnits.map((entry, idx) => `
              <div class="olm-glass-card" data-search-idx="${idx}">
                <div class="olm-item-top">
                  <span>
                    <span class="olm-item-num">Câu ${entry.qIdx + 1}</span>
                    <span class="olm-unit-tag">${escapeHtml(entry.unit.kind)}</span>
                  </span>
                  <span class="olm-item-btns">
                    <button type="button" class="olm-mini-btn olm-copy-unit" data-search-idx="${idx}">coppy</button>
                  </span>
                </div>
                <div class="olm-item-content">${entry.unit.displayHtml}</div>
              </div>
            `).join("");

            this.el.body.querySelectorAll(".olm-copy-unit").forEach(btn => {
                btn.onclick = async () => {
                    const idx = Number(btn.dataset.searchIdx);
                    const text = matchedUnits[idx]?.unit?.copyText || "";
                    if (!text) return;
                    const ok = await copyToClipboard(text);
                    const old = btn.textContent;
                    btn.textContent = ok ? "đã coppy" : "lỗi";
                    setTimeout(() => { btn.textContent = old; }, 1000);
                };
            });

            ensureMJ().then(() => {
                try { window.MathJax?.typesetPromise?.([this.el.body]); } catch {}
            });
        },

        renderAnswers() {
            if (!S.items.length) {
                if (this.el.searchMeta) this.el.searchMeta.style.display = "none";
                this.el.body.innerHTML = `<div style="padding:14px 6px;text-align:center;color:#334155;font-size:10px;">Chờ dữ liệu bài tập...</div>`;
                return;
            }
            if (S.parsed.length !== S.items.length) S.parsed = S.items.map(parse);

            const normQuery = normalizeSearchStr(S.searchQuery);
            if (normQuery) {
                this.renderAnswerSearchResults(normQuery);
                return;
            }

            if (this.el.searchMeta) {
                this.el.searchMeta.style.display = "none";
                this.el.searchMeta.textContent = "";
            }

            const junkPatterns = [
                /bạn phải code để hiển thị câu hỏi ở đây!?/i,
                /require\(["']orange["']\)\s*;?/i,
                /orange\.run\(['"]virtual['"]\)\s*;?/i,
                /\b\w+\.shuffle\s*=\s*0\s*;?/gi
            ];

            const ri = (html, parsedItem) => {
                const t = document.createElement("div");
                t.innerHTML = html;

                t.querySelectorAll(".exp").forEach(exp => exp.remove());

                if (parsedItem?.tfStatements && parsedItem.tfStatements.length > 0) {
                    const list = document.createElement("div");
                    list.className = "olm-tf-list";
                    parsedItem.tfStatements.forEach(st => {
                        const row = document.createElement("div");
                        row.className = "olm-tf-row";

                        const spanTxt = document.createElement("span");
                        spanTxt.className = "olm-tf-text";
                        spanTxt.textContent = st.text;

                        const badge = document.createElement("span");
                        badge.className = `olm-ds-badge ${st.isTrue ? "is-d" : "is-s"}`;
                        badge.textContent = st.isTrue ? "Đ" : "S";

                        row.appendChild(spanTxt);
                        row.appendChild(badge);
                        list.appendChild(row);
                    });
                    return list.outerHTML;
                }

                const hasCorrectOpt = t.querySelectorAll("ol > li.correctAnswer, ul > li.correctAnswer").length > 0;
                if (hasCorrectOpt) {
                    t.querySelectorAll("ol > li, ul > li").forEach(li => {
                        if (!li.classList.contains("correctAnswer")) li.remove();
                        else {
                            const cleaned = cleanLabelText(li.textContent);
                            if (cleaned) li.textContent = cleaned;
                        }
                    });
                }

                const fills = [];
                t.querySelectorAll("input[data-accept]").forEach(inp => {
                    const sp = document.createElement("span");
                    sp.className = "fill-answer";
                    sp.textContent = "Đáp án: " + (inp.getAttribute("data-accept") || "");
                    fills.push(sp);
                    inp.replaceWith(sp);
                });

                if (hasCorrectOpt || fills.length > 0) {
                    t.querySelectorAll("p, h1, h2, h3, h4, h5, h6").forEach(el => {
                        if (!el.closest("li.correctAnswer") && !el.querySelector(".fill-answer")) {
                            el.remove();
                        }
                    });
                }

                Array.from(t.querySelectorAll("*")).reverse().forEach(el => {
                    const txt = (el.textContent || "").trim();
                    if (junkPatterns.some(rx => rx.test(txt)) && el.children.length === 0) {
                        el.remove();
                    }
                });

                const walker = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
                const textNodes = [];
                let cur;
                while ((cur = walker.nextNode())) textNodes.push(cur);
                textNodes.forEach(node => {
                    let v = node.nodeValue || "";
                    junkPatterns.forEach(rx => {
                        rx.lastIndex = 0;
                        v = v.replace(rx, "");
                    });
                    if (!node.parentElement?.closest(".fill-answer")) {
                        v = v.replace(/^\s*#+\s*/, "");
                    }
                    node.nodeValue = v;
                });

                return t.innerHTML;
            };

            const renderedItems = S.items.map((h, i) => {
                const isCol = !!S.collapsedItems[i];
                const contentHtml = ri(h, S.parsed[i]);
                return `
                  <div class="olm-glass-card" data-idx="${i}">
                    <div class="olm-item-top">
                      <span class="olm-item-num">Câu ${i + 1}</span>
                      <span class="olm-item-btns">
                        <button type="button" class="olm-mini-btn olm-copy-one" data-idx="${i}">coppy</button>
                        <button type="button" class="olm-mini-btn olm-toggle-one" data-idx="${i}">${isCol ? "hiện" : "ẩn"}</button>
                      </span>
                    </div>
                    <div class="olm-item-content ${isCol ? "olm-collapsed" : ""}">${contentHtml}</div>
                  </div>
                `;
            });

            this.el.body.innerHTML = renderedItems.join("");

            this.el.body.querySelectorAll(".olm-copy-one").forEach(btn => {
                btn.onclick = async () => {
                    const idx = Number(btn.dataset.idx);
                    const contentEl = this.el.body.querySelector(`.olm-glass-card[data-idx="${idx}"] .olm-item-content`);
                    const text = this.extractAnswerOnlyText(contentEl);
                    if (!text) return;
                    const ok = await copyToClipboard(text);
                    const old = btn.textContent;
                    btn.textContent = ok ? "đã coppy" : "lỗi";
                    setTimeout(() => { btn.textContent = old; }, 1000);
                };
            });

            this.el.body.querySelectorAll(".olm-toggle-one").forEach(btn => {
                btn.onclick = () => {
                    const idx = Number(btn.dataset.idx);
                    const nextState = !S.collapsedItems[idx];
                    S.collapsedItems[idx] = nextState;
                    const contentEl = this.el.body.querySelector(`.olm-glass-card[data-idx="${idx}"] .olm-item-content`);
                    if (contentEl) contentEl.classList.toggle("olm-collapsed", nextState);
                    btn.textContent = nextState ? "hiện" : "ẩn";
                };
            });

            ensureMJ().then(() => {
                try { window.MathJax?.typesetPromise?.([this.el.body]); } catch {}
            });
        },

        renderKeyTab() {
            if (keyCountdownTimer) {
                clearInterval(keyCountdownTimer);
                keyCountdownTimer = null;
            }

            const savedKey = loadSavedKey();
            const meta = loadKeyMeta();
            const access = getKeyAccessState();
            const badgeText = access.active ? "Đang kích hoạt" : (savedKey ? "Hết hạn / Khóa" : "Chưa kích hoạt");
            const initCountdown = access.active ? formatCountdown(access.expiresAt) : "00:00:00";

            this.el.body.innerHTML = `
                <div class="olm-key-card">
                    <div class="olm-key-top">
                        <span class="olm-key-title">Key tài khoản</span>
                        <span class="olm-key-badge ${access.active ? '' : 'is-off'}" id="olm-key-badge">${escapeHtml(badgeText)}</span>
                    </div>
                    <div class="olm-key-box">
                        <span class="olm-key-masked" id="olm-key-masked" data-revealed="0">${escapeHtml(maskKeyDisplay(savedKey))}</span>
                        <span class="olm-item-btns">
                            <button type="button" class="olm-mini-btn" id="olm-key-reveal">hiện</button>
                            <button type="button" class="olm-mini-btn" id="olm-key-copy">copy</button>
                            <button type="button" class="olm-mini-btn" id="olm-key-del">xóa</button>
                        </span>
                    </div>
                    <div class="olm-key-info-box">
                        <div class="olm-key-info-line">
                            <span class="olm-key-info-lbl">Hạn còn lại:</span>
                            <span class="olm-key-info-val olm-countdown-green" id="olm-key-countdown">${escapeHtml(initCountdown)}</span>
                        </div>
                    </div>
                    <div class="olm-key-actions-row">
                        <button type="button" class="olm-key-sec-btn" id="olm-key-free24">vượt link lấy key free 24h</button>
                    </div>
                    <div class="olm-key-apply-row">
                        <input type="text" id="olm-key-input" class="olm-key-input" value="${escapeHtml(savedKey)}" placeholder="Nhập key..." autocomplete="off" spellcheck="false">
                        <button type="button" class="olm-key-apply-btn" id="olm-key-apply">Áp dụng</button>
                    </div>
                    <div class="olm-status-msg" id="olm-key-msg" style="color:${access.active ? '#15803d' : '#b91c1c'}">${escapeHtml(access.active ? (meta?.msg || 'Key đang hoạt động') : (savedKey ? access.reason : 'Nhập key và bấm Áp dụng'))}</div>
                </div>
            `;

            const maskedEl = this.el.body.querySelector("#olm-key-masked");
            const revealBtn = this.el.body.querySelector("#olm-key-reveal");
            const copyBtn = this.el.body.querySelector("#olm-key-copy");
            const delBtn = this.el.body.querySelector("#olm-key-del");
            const free24Btn = this.el.body.querySelector("#olm-key-free24");
            const inputEl = this.el.body.querySelector("#olm-key-input");
            const applyBtn = this.el.body.querySelector("#olm-key-apply");
            const msgEl = this.el.body.querySelector("#olm-key-msg");
            const badgeEl = this.el.body.querySelector("#olm-key-badge");
            const cdEl = this.el.body.querySelector("#olm-key-countdown");

            const tickCountdown = () => {
                const curAccess = getKeyAccessState();
                if (!curAccess.active) {
                    if (cdEl) {
                        cdEl.classList.remove("olm-countdown-green");
                        cdEl.textContent = "Đã hết hạn";
                    }
                    if (badgeEl) {
                        badgeEl.classList.add("is-off");
                        badgeEl.textContent = "Hết hạn / Khóa";
                    }
                    if (msgEl && loadSavedKey()) {
                        msgEl.style.color = "#b91c1c";
                        msgEl.textContent = "Hết key — các chức năng đã bị khóa.";
                    }
                    if (keyCountdownTimer) {
                        clearInterval(keyCountdownTimer);
                        keyCountdownTimer = null;
                    }
                    return;
                }
                if (cdEl) {
                    cdEl.classList.add("olm-countdown-green");
                    cdEl.textContent = formatCountdown(curAccess.expiresAt);
                }
            };

            if (access.active) {
                keyCountdownTimer = setInterval(tickCountdown, 1000);
            }

            if (revealBtn && maskedEl) {
                revealBtn.onclick = () => {
                    const cur = loadSavedKey();
                    if (!cur) return;
                    const rev = maskedEl.dataset.revealed === "1";
                    maskedEl.dataset.revealed = rev ? "0" : "1";
                    maskedEl.textContent = rev ? maskKeyDisplay(cur) : cur;
                    revealBtn.textContent = rev ? "hiện" : "ẩn";
                };
            }

            if (copyBtn) {
                copyBtn.onclick = async () => {
                    const cur = loadSavedKey() || (inputEl?.value || "").trim();
                    if (!cur) return;
                    const ok = await copyToClipboard(cur);
                    const old = copyBtn.textContent;
                    copyBtn.textContent = ok ? "đã copy" : "lỗi";
                    setTimeout(() => { copyBtn.textContent = old; }, 1000);
                };
            }

            if (delBtn) {
                delBtn.onclick = () => {
                    saveKey("");
                    saveKeyMeta(null);
                    if (inputEl) inputEl.value = "";
                    this.renderKeyTab();
                };
            }

            if (free24Btn) {
                free24Btn.onclick = () => {
                    window.open(FREE_24H_LINK4M_URL, "_blank", "noopener,noreferrer");
                };
            }

            if (applyBtn && inputEl) {
                applyBtn.onclick = async () => {
                    const raw = (inputEl.value || "").trim();
                    applyBtn.disabled = true;
                    applyBtn.textContent = "...";
                    if (msgEl) {
                        msgEl.style.color = "#0369a1";
                        msgEl.textContent = "Đang kiểm tra key...";
                    }
                    const res = await verifyKeyAuto(raw);
                    if (res.ok) {
                        saveKey(raw);
                        saveKeyMeta({
                            scope: res.scope,
                            expiresAt: res.expiresAt,
                            msg: res.msg
                        });
                        if (msgEl) {
                            msgEl.style.color = "#15803d";
                            msgEl.textContent = res.msg;
                        }
                        this.renderKeyTab();
                    } else {
                        saveKeyMeta(null);
                        if (badgeEl) {
                            badgeEl.classList.add("is-off");
                            badgeEl.textContent = "Chưa kích hoạt";
                        }
                        if (cdEl) {
                            cdEl.classList.add("olm-countdown-green");
                            cdEl.textContent = "00:00:00";
                        }
                        if (msgEl) {
                            msgEl.style.color = "#b91c1c";
                            msgEl.textContent = res.msg;
                        }
                    }
                    applyBtn.disabled = false;
                    applyBtn.textContent = "Áp dụng";
                };
            }
        },

        renderAuto() {
            const n = S.parsed.length;
            const defaultTime = Math.max(60, n * 12);
            const savedDone = isMarkedCompletedLocally(getCateId());
            const initialStatus = savedDone
                ? `Đã hoàn thành bài (${savedDone.score || '10'}đ)`
                : '';

            this.el.body.innerHTML = `
                <div class="olm-glass-card">
                    <div class="olm-auto-row">
                        <span class="olm-auto-label">Điểm:</span>
                        <input type="number" id="olm-score-input" class="olm-auto-input" value="10" min="0" max="10" step="0.25">
                    </div>
                    <div class="olm-auto-row">
                        <span class="olm-auto-label">Giây:</span>
                        <input type="number" id="olm-time-input" class="olm-auto-input" value="${defaultTime}" min="10" max="9999">
                    </div>
                    <button class="olm-auto-btn" id="olm-submit-btn" ${n === 0 ? "disabled" : ""}>Gửi điểm</button>
                    <div class="olm-status-msg" id="olm-submit-status" style="color:${savedDone ? '#15803d' : '#0f172a'}">${initialStatus}</div>
                </div>
            `;

            const btn = this.el.body.querySelector("#olm-submit-btn");
            if (!btn) return;
            btn.onclick = async () => {
                const time = parseInt(this.el.body.querySelector("#olm-time-input")?.value, 10) || defaultTime;
                const rawScore = this.el.body.querySelector("#olm-score-input")?.value ?? "10";
                const scoreStr = normalizeScore(rawScore);
                const st = this.el.body.querySelector("#olm-submit-status");
                btn.disabled = true;
                btn.textContent = "Đang gửi...";
                if (st) { st.style.color = "#0369a1"; st.textContent = `Đang gửi ${scoreStr} điểm...`; }
                try {
                    const res = await apiSubmit(time, scoreStr);
                    if (res.ok) {
                        if (st) {
                            st.style.color = res.hasErrorFlag ? "#b45309" : "#15803d";
                            st.textContent = `Đã hoàn thành bài (${scoreStr}đ)`;
                        }
                        btn.disabled = false;
                        btn.textContent = "Gửi điểm";
                        setTimeout(() => {
                            window.location.reload();
                        }, 800);
                    } else {
                        if (st) { st.style.color = "#b91c1c"; st.textContent = `Thất bại (${res.reason || 'Lỗi'})`; }
                        btn.disabled = false;
                        btn.textContent = "Gửi điểm";
                    }
                } catch (err) {
                    if (st) { st.style.color = "#b91c1c"; st.textContent = `Lỗi: ${err.message}`; }
                    btn.disabled = false;
                    btn.textContent = "Gửi điểm";
                }
            };
        }
    };

    window.addEventListener("message", ev => {
        const m = ev.data;
        if (!m) return;
        if (m.type === "OLM_CD" && m.d) {
            S.cd = m.d;
            if (ui.el.box) ui.render();
        }
        if (m.type === "OLM_Q") {
            const d = (m.contents || []).map(c => dec(c)).filter(Boolean);
            if (!d.length) return;
            S.items.push(...d);
            S.parsed = S.items.map(parse);
            if (ui.el.box) ui.render();
        }
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => ui.init());
    } else {
        ui.init();
    }
})();
