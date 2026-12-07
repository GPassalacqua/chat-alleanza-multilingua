/* chat_identita.js - Gestione Avatar, ID Browser e Profilo Locale */
const AVATAR_DEFAULT = String.fromCodePoint(0x1F91D);
const ICONA_SCARICA = String.fromCodePoint(0x1F4E5);

const AVATAR_DISPONIBILI = new Array(
  { id: "un", label: String.fromCodePoint(0x1F91D), nome: "Alleanza" },
  { id: "af", label: String.fromCodePoint(0x1F9D1, 0x1F3FF), nome: "Africa" },
  { id: "as", label: String.fromCodePoint(0x1F9D1, 0x1F3FB), nome: "Asia" },
  { id: "eu", label: String.fromCodePoint(0x1F9D1, 0x1F3FD), nome: "Europa" },
  { id: "gu", label: String.fromCodePoint(0x1F9D9), nome: "Mago" },
  { id: "ca", label: String.fromCodePoint(0x1F9B8), nome: "Eroe" },
  { id: "ro", label: String.fromCodePoint(0x1F916), nome: "Robot" },
  { id: "al", label: String.fromCodePoint(0x1F47D), nome: "Alieno" },
  { id: "dr", label: String.fromCodePoint(0x1F409), nome: "Drago" },
  { id: "le", label: String.fromCodePoint(0x1F981), nome: "Leone" },
  { id: "lu", label: String.fromCodePoint(0x1F43A), nome: "Lupo" },
  { id: "aq", label: String.fromCodePoint(0x1F985), nome: "Aquila" },
  { id: "sc", label: String.fromCodePoint(0x1F6E1), nome: "Scudo" },
  { id: "sp", label: String.fromCodePoint(0x2694), nome: "Spade" },
  { id: "co", label: String.fromCodePoint(0x1F451), nome: "Corona" },
  { id: "st", label: String.fromCodePoint(0x2B50), nome: "Stella" }
);

function ottieniBrowserId() {
  let id = "";
  try { id = localStorage.getItem("chatAlleanzaBrowserId") || ""; } catch (e) {}
  if (!id) {
    const base = [
      navigator.userAgent || "",
      screen.width + "x" + screen.height,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
      Math.random().toString(36).slice(2, 10)
    ].join("|");
    let hash = 0;
    for (let i = 0; i < base.length; i++) {
      hash = ((hash << 5) - hash) + base.charCodeAt(i);
      hash |= 0;
    }
    id = "BRW-" + Math.abs(hash).toString(36) + "-" + Date.now().toString(36);
    try { localStorage.setItem("chatAlleanzaBrowserId", id); } catch (e) {}
  }
  return id;
}

function leggiCookieAuth() {
  try {
    const match = document.cookie.match(/(?:^|;\s*)chat_alleanza_auth=([^;]*)/);
    if (match) return JSON.parse(decodeURIComponent(match[1]));
  } catch (e) {}
  return null;
}

function salvaCookieAuth(dati) {
  try {
    const val = encodeURIComponent(JSON.stringify(dati));
    document.cookie = "chat_alleanza_auth=" + val + "; max-age=31536000; path=/; SameSite=Lax";
  } catch (e) {}
}

function caricaProfiloSalvato() {
  try {
    const raw = localStorage.getItem("chatAlleanzaProfilo");
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.nome) return p;
    }
  } catch (e) {}
  return leggiCookieAuth();
}

function salvaProfiloLocale(profilo) {
  const dati = {
    nome: profilo.nome,
    userPass: profilo.userPass || "",
    lingua: profilo.lingua,
    avatar: profilo.avatar || AVATAR_DEFAULT,
    stanza: profilo.stanza || "Generale"
  };
  try { localStorage.setItem("chatAlleanzaProfilo", JSON.stringify(dati)); } catch (e) {}
  salvaCookieAuth(dati);
}
