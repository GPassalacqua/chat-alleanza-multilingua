/* ui-traduttore.js - Lingua permanente (localStorage) vs singola sessione (sessionStorage) */

(function () {
  const CACHE_KEY = "chat_ui_traduzioni_v1";
  let cacheUI = {};
  try {
    cacheUI = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  } catch (e) { cacheUI = {}; }

  function salvaCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cacheUI)); } catch (e) {}
  }

  function rilevaLinguaNatia() {
    const temp = sessionStorage.getItem("linguaSessioneTemp");
    if (temp) return temp.toLowerCase();

    const salvata = localStorage.getItem("miaLinguaScelta");
    if (salvata) return salvata.toLowerCase();

    const nav = (navigator.language || navigator.userLanguage || "it").split("-")[0].toLowerCase();
    return /^[a-z]{2,5}$/.test(nav) ? nav : "it";
  }

  async function traduciTestoUI(testo, targetLang) {
    const pulito = testo.trim();
    if (!pulito || targetLang === "it") return testo;
    if (cacheUI[targetLang] && cacheUI[targetLang][pulito]) {
      return cacheUI[targetLang][pulito];
    }
    try {
      const p = String.fromCharCode(46);
      const url = "https://translate" + p + "googleapis" + p + "com/translate_a/single?client=gtx&sl=it&tl="
        + encodeURIComponent(targetLang) + "&dt=t&q=" + encodeURIComponent(pulito);
      const res = await fetch(url);
      const dati = await res.json();
      const tradotto = dati[0].map((riga) => riga[0]).join("");
      if (tradotto) {
        if (!cacheUI[targetLang]) cacheUI[targetLang] = {};
        cacheUI[targetLang][pulito] = tradotto;
        salvaCache();
        return tradotto;
      }
    } catch (e) {}
    return testo;
  }

  async function applicaLinguaInterfaccia(lingua, soloSessione = false) {
    const target = (lingua || rilevaLinguaNatia()).toLowerCase();
    if (soloSessione) {
      sessionStorage.setItem("linguaSessioneTemp", target);
    } else {
      localStorage.setItem("miaLinguaScelta", target);
      sessionStorage.removeItem("linguaSessioneTemp");
    }

    const elementi = document.querySelectorAll("[data-ui]");
    for (const el of elementi) {
      if (!el.dataset.origIt) {
        el.dataset.origIt = el.textContent.trim();
      }
      el.textContent = await traduciTestoUI(el.dataset.origIt, target);
    }

    const placeholders = document.querySelectorAll("[data-ui-ph]");
    for (const el of placeholders) {
      if (!el.dataset.origPhIt) {
        el.dataset.origPhIt = el.getAttribute("placeholder") || "";
      }
      el.setAttribute("placeholder", await traduciTestoUI(el.dataset.origPhIt, target));
    }
  }

  window.applicaLinguaInterfaccia = applicaLinguaInterfaccia;
  window.rilevaLinguaNatia = rilevaLinguaNatia;

  window.addEventListener("DOMContentLoaded", () => {
    const lingua = rilevaLinguaNatia();
    const sel = document.getElementById("miaLingua");
    if (sel) {
      sel.value = lingua;
      sel.addEventListener("change", () => {
        if (sel.value) {
          applicaLinguaInterfaccia(sel.value, true);
        }
      });
    }
    applicaLinguaInterfaccia(lingua, Boolean(sessionStorage.getItem("linguaSessioneTemp")));
  });
})();
