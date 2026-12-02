/* Lingue.js */

const fcp = (...c) => String.fromCodePoint(...c);

const ETICHETTE_PARLO = {
  it: "Io parlo:", en: "I speak:", es: "Yo hablo:", fr: "Je parle:",
  de: "Ich spreche:", pt: "Eu falo:", tr: "Konustugum dil:", pl: "Mowie po:",
  ro: "Vorbesc:", nl: "Ik spreek:",
  ru: fcp(0x042F, 0x20, 0x0433, 0x043E, 0x0432, 0x043E, 0x0440, 0x044E, 0x3A),
  ar: fcp(0x0623, 0x0646, 0x0627, 0x20, 0x0623, 0x062A, 0x062D, 0x062F, 0x062B, 0x3A),
  uk: fcp(0x042F, 0x20, 0x0440, 0x043E, 0x0437, 0x043C, 0x043E, 0x0432, 0x043B, 0x044F, 0x044E, 0x3A),
  el: fcp(0x039C, 0x03B9, 0x03BB, 0x03AC, 0x03C9, 0x3A),
  zh: fcp(0x6211, 0x8BF4, 0xFF1A),
  ja: fcp(0x4F7F, 0x7528, 0x8A00, 0x8A9E, 0xFF1A),
  ko: fcp(0xC0AC, 0xC6A9, 0x20, 0xC5B8, 0xC5B4, 0x3A)
};

const LINGUE_BASE = new Array(
  { code: "it", nome: "Italiano" }, { code: "en", nome: "English" },
  { code: "es", nome: "Espanol" }, { code: "fr", nome: "Francais" },
  { code: "de", nome: "Deutsch" }, { code: "pt", nome: "Portugues" },
  { code: "tr", nome: "Turkce" }, { code: "pl", nome: "Polski" },
  { code: "ro", nome: "Romana" }, { code: "nl", nome: "Nederlands" },
  { code: "ru", nome: fcp(0x0420, 0x0443, 0x0441, 0x0441, 0x043A, 0x0438, 0x0439) },
  { code: "ar", nome: fcp(0x0627, 0x0644, 0x0639, 0x0631, 0x0628, 0x064A, 0x0629) },
  { code: "uk", nome: fcp(0x0423, 0x043A, 0x0440, 0x0430, 0x0457, 0x043D, 0x0441, 0x044C, 0x043A, 0x0430) },
  { code: "el", nome: fcp(0x0395, 0x03BB, 0x03BB, 0x03B7, 0x03BD, 0x03B9, 0x03BA, 0x03AC) },
  { code: "zh", nome: fcp(0x4E2D, 0x6587) },
  { code: "ja", nome: fcp(0x65E5, 0x672C, 0x8A9E) },
  { code: "ko", nome: fcp(0xD55C, 0xAD6D, 0xC5B4) }
);

let lingueCondiviseServer = new Array();

function collegaSocketLingue() {
  if (typeof socket !== "undefined") {
    socket.on("aggiorna_lingue_extra", (lista) => {
      if (Array.isArray(lista)) {
        lingueCondiviseServer = lista.map((l) => ({
          code: String(l.code || "").trim().toLowerCase(),
          nome: String(l.nome || "").trim()
        }));
        const sel = document.getElementById("miaLingua");
        popolaSelectLingue(sel ? sel.value : null);
      }
    });
  } else {
    setTimeout(collegaSocketLingue, 200);
  }
}
collegaSocketLingue();


function aggiornaEtichettaIoParlo() {
  const langBrowser = (navigator.language || "it").slice(0, 2).toLowerCase();
  const testo = ETICHETTE_PARLO[langBrowser] || ETICHETTE_PARLO.en;
  const sel = document.getElementById("miaLingua");
  if (!sel) return;
  const label = document.querySelector('label[for="miaLingua"]') || sel.previousElementSibling;
  if (label && label.tagName === "LABEL") {
    label.textContent = testo;
  }
}

function ottieniElencoLingue() {
  let locali = new Array();
  try {
    const salvate = JSON.parse(localStorage.getItem("lingueExtraChat"));
    if (Array.isArray(salvate)) locali = salvate;
  } catch {}
  const unite = LINGUE_BASE.concat(lingueCondiviseServer, locali);
  const uniche = new Array();
  unite.forEach((l) => {
    if (l && l.code) {
      const cleanCode = String(l.code).trim().toLowerCase();
      const cleanNome = String(l.nome || cleanCode.toUpperCase()).trim();
      if (cleanCode && !uniche.some((u) => u.code === cleanCode)) {
        uniche.push({ code: cleanCode, nome: cleanNome });
      }
    }
  });
  return uniche;
}

function generaOpzioniLingueHTML() {
  return ottieniElencoLingue()
    .map((l) => `<option value="${l.code}">${l.nome} (${l.code.toUpperCase()})</option>`)
    .join("") + `<option value="__ALTRO__">+ Aggiungi lingua (ISO)...</option>`;
}

function popolaSelectLingue(linguaAttuale) {
  const html = generaOpzioniLingueHTML();
  const listaId = new Array("miaLingua", "reg-lingua");
  listaId.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = html;
      if (linguaAttuale) el.value = linguaAttuale;
    }
  });
}

function gestisciSceltaAltraLingua(selectEl, fallback) {
  const code = prompt("Inserisci codice lingua ISO 2 lettere (es. sv, hi, hu, cs, vi):");
  if (!code || !/^[a-zA-Z]{2,5}$/.test(code.trim())) {
    selectEl.value = fallback;
    return null;
  }
  const c = code.trim().toLowerCase();
  const nome = (prompt("Nome della lingua (es. Svenska):", c.toUpperCase()) || c.toUpperCase()).trim();
  let extra = new Array();
  try { extra = JSON.parse(localStorage.getItem("lingueExtraChat")) || new Array(); } catch {}
  if (!ottieniElencoLingue().some((l) => l.code === c)) {
    extra.push({ code: c, nome });
    localStorage.setItem("lingueExtraChat", JSON.stringify(extra));
  }
  if (window.socket) {
    window.socket.emit("nuova_lingua_globale", { code: c, nome });
  }
  popolaSelectLingue(c);
  return c;
}
