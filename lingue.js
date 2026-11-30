const ETICHETTE_PARLO = {
  it: "Io parlo:", en: "I speak:", es: "Yo hablo:", fr: "Je parle:",
  de: "Ich spreche:", pt: "Eu falo:", ru: "? ??????:", ar: "??? ?????:",
  tr: "Konustugum dil:", pl: "Mówie po:", ro: "Vorbesc:", uk: "? ?????????:",
  nl: "Ik spreek:", el: "?????:", zh: "??:", ja: "????:", ko: "?? ??:"
};

const LINGUE_BASE = new Array(
  { code: "it", nome: "Italiano" }, { code: "en", nome: "English" },
  { code: "es", nome: "Español" }, { code: "fr", nome: "Français" },
  { code: "de", nome: "Deutsch" }, { code: "pt", nome: "Português" },
  { code: "ru", nome: "???????" }, { code: "ar", nome: "???????" },
  { code: "tr", nome: "Türkçe" }, { code: "pl", nome: "Polski" },
  { code: "ro", nome: "Româna" }, { code: "uk", nome: "??????????" },
  { code: "nl", nome: "Nederlands" }, { code: "el", nome: "????????" },
  { code: "zh", nome: "??" }, { code: "ja", nome: "???" },
  { code: "ko", nome: "???" }
);

function aggiornaEtichettaIoParlo() {
  const langBrowser = (navigator.language || "it").slice(0, 2).toLowerCase();
  const testo = ETICHETTE_PARLO[langBrowser] || ETICHETTE_PARLO.en;
  const sel = document.getElementById("miaLingua");
  if (!sel) return;
  const label = document.querySelector('label[for="miaLingua"]') || sel.previousElementSibling;
  if (label && label.tagName === "LABEL") {
    label.textContent = testo;
  } else if (sel.previousSibling && sel.previousSibling.nodeType === 3) {
    sel.previousSibling.textContent = " " + testo + " ";
  }
}

function ottieniElencoLingue() {
  let extra = new Array();
  try {
    const salvate = JSON.parse(localStorage.getItem("lingueExtraChat"));
    if (Array.isArray(salvate)) extra = salvate;
  } catch {}
  return LINGUE_BASE.concat(extra);
}

function generaOpzioniLingueHTML() {
  return ottieniElencoLingue()
    .map((l) => `<option value="${l.code}">${l.nome} (${l.code.toUpperCase()})</option>`)
    .join("") + `<option value="__ALTRO__">+ Aggiungi lingua (ISO)...</option>`;
}

function popolaSelectLingue(linguaAttuale) {
  const html = generaOpzioniLingueHTML();
  ["miaLingua", "reg-lingua"].forEach((id) => {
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
  const nome = prompt("Nome della lingua (es. Svenska):", c.toUpperCase()) || c.toUpperCase();
  let extra = new Array();
  try { extra = JSON.parse(localStorage.getItem("lingueExtraChat")) || new Array(); } catch {}
  if (!ottieniElencoLingue().some((l) => l.code === c)) {
    extra.push({ code: c, nome: nome.trim() });
    localStorage.setItem("lingueExtraChat", JSON.stringify(extra));
  }
  popolaSelectLingue(c);
  return c;
}
