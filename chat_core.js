/* chat_core.js - Parte 1: Connessione, cookie, profilo e auto-accesso */
const socket = io();
window.socket = socket;

const AVATAR_DEFAULT = String.fromCodePoint(0x1F91D);
const ICONA_SCARICA = String.fromCodePoint(0x1F4E5);
const AVATAR_DISPONIBILI = new Array(
  { id: "af", label: String.fromCodePoint(0x1F9D1, 0x1F3FF), nome: "Africa" },
  { id: "as", label: String.fromCodePoint(0x1F9D1, 0x1F3FB), nome: "Asia" },
  { id: "eu", label: String.fromCodePoint(0x1F9D1, 0x1F3FD), nome: "Europa / Americhe" },
  { id: "un", label: AVATAR_DEFAULT, nome: "Alleanza" }
);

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

const profiloSalvato = caricaProfiloSalvato();
const linguaSessione = sessionStorage.getItem("linguaSessioneTemp");

let mioProfilo = {
  registrato: false,
  nome: profiloSalvato ? profiloSalvato.nome : "",
  userPass: profiloSalvato ? (profiloSalvato.userPass || "") : "",
  lingua: linguaSessione || (profiloSalvato ? profiloSalvato.lingua : (typeof rilevaLinguaNatia === "function" ? rilevaLinguaNatia() : "it")),
  avatar: profiloSalvato ? (profiloSalvato.avatar || AVATAR_DEFAULT) : AVATAR_DEFAULT,
  stanza: profiloSalvato ? (profiloSalvato.stanza || "Generale") : "Generale"
};

let stanzeDisponibili = new Array();
let autoAccessoEseguito = false;

const selectStanza = document.getElementById("stanza");
const selectLingua = document.getElementById("miaLingua");
const inputNick = document.getElementById("nickname");
const inputMessaggio = document.getElementById("msgInput");
const boxChat = document.getElementById("chatBox");
const btnInvia = document.getElementById("btnInvia");
const btnNuovaStanza = document.getElementById("btn-nuova-stanza");
/* chat_core.js - Parte 2: Generatore file accesso e auto-login */
function aggiornaTendineStanze() {
  const lucchetto = String.fromCodePoint(0x1F512);
  const opzioniHTML = stanzeDisponibili
    .map((s) => `<option value="${s.nome}">${s.protetta ? lucchetto + " " : ""}${s.nome}</option>`)
    .join("");

  if (selectStanza) {
    selectStanza.innerHTML = opzioniHTML;
    selectStanza.value = mioProfilo.stanza;
  }
  const regStanza = document.getElementById("reg-stanza");
  if (regStanza) {
    regStanza.innerHTML = opzioniHTML;
  }
}

function scaricaFileAccesso(nome, userPass, lingua, stanza, roomPass) {
  const n = (nome || "").trim();
  if (!n) return alert("Inserisci prima il tuo Nickname per generare il file.");
  const baseUrl = window.location.origin + window.location.pathname;
  const q = new URLSearchParams();
  q.set("nick", n);
  if (userPass) q.set("upass", userPass);
  if (lingua) q.set("lang", lingua);
  if (stanza) q.set("stanza", stanza);
  if (roomPass) q.set("rpass", roomPass);

  const linkCompleto = baseUrl + "?" + q.toString();
  const contenutoHTML = "<!DOCTYPE html><html><head><meta charset=\"UTF-8\">"
    + "<title>Accesso Chat Alleanza - " + n + "</title>"
    + "<meta http-equiv=\"refresh\" content=\"0;url=" + linkCompleto + "\">"
    + "</head><body style=\"font-family:sans-serif;text-align:center;padding:40px;\">"
    + "<p>Connessione automatica alla Chat Alleanza in corso...</p>"
    + "<p><a href=\"" + linkCompleto + "\">Clicca qui se non parte in automatico</a></p>"
    + "<script>window.location.replace(" + JSON.stringify(linkCompleto) + ");<\/script>"
    + "</body></html>";

  const blob = new Blob(new Array(contenutoHTML), { type: "text/html;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "accesso-chat-" + n.replace(/[^a-zA-Z0-9_-]/g, "_") + ".html";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
}

function tentaAutoAccesso() {
  if (autoAccessoEseguito || mioProfilo.registrato) return false;

  const params = new URLSearchParams(window.location.search);
  const nickUrl = (params.get("nick") || "").trim().slice(0, 15);
  const uPassUrl = (params.get("upass") || "").trim();
  const langUrl = (params.get("lang") || "").trim().toLowerCase();
  const stanzaUrl = (params.get("stanza") || "").trim().slice(0, 25);
  const rPassUrl = (params.get("rpass") || "").trim();

  if (nickUrl) {
    autoAccessoEseguito = true;
    const linguaScelta = langUrl || mioProfilo.lingua;
    const stanzaTarget = stanzaUrl || "Generale";
    const esisteGia = stanzeDisponibili.some((s) => s.nome === stanzaTarget);
    if (typeof applicaLinguaInterfaccia === "function" && langUrl) {
      applicaLinguaInterfaccia(langUrl, false);
    }
    socket.emit("registra_e_entra", {
      nome: nickUrl,
      userPass: uPassUrl,
      lingua: linguaScelta,
      avatar: mioProfilo.avatar,
      stanza: stanzaTarget,
      password: rPassUrl,
      creaNuova: !esisteGia
    });
    return true;
  }

  const salvato = caricaProfiloSalvato();
  if (salvato && salvato.nome) {
    autoAccessoEseguito = true;
    const stanzaTarget = stanzeDisponibili.some((s) => s.nome === salvato.stanza && !s.protetta)
      ? salvato.stanza
      : "Generale";
    const linguaAttiva = sessionStorage.getItem("linguaSessioneTemp") || salvato.lingua || mioProfilo.lingua;
    socket.emit("registra_e_entra", {
      nome: salvato.nome,
      userPass: salvato.userPass || "",
      lingua: linguaAttiva,
      avatar: salvato.avatar || AVATAR_DEFAULT,
      stanza: stanzaTarget,
      password: "",
      creaNuova: false
    });
    return true;
  }

  return false;
}

socket.on("lista_stanze", (elenco) => {
  stanzeDisponibili = elenco;
  aggiornaTendineStanze();
  tentaAutoAccesso();
});
/* chat_core.js - Parte 3: Modale profilo, download file ed eventi */
function mostraFinestraStanza(soloCambioStanza = false, modificaProfilo = false) {
  const vecchio = document.getElementById("modale-registrazione");
  if (vecchio) vecchio.remove();

  const params = new URLSearchParams(window.location.search);
  const nickPrecomp = (params.get("nick") || mioProfilo.nome || "").trim();
  const uPassPrecomp = (params.get("upass") || mioProfilo.userPass || "").trim();
  const stanzaPrecomp = (params.get("stanza") || "").trim();

  const overlay = document.createElement("div");
  overlay.id = "modale-registrazione";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.78); display:flex; align-items:center; justify-content:center; z-index:9999; padding:12px;";

  const bottoniAvatar = AVATAR_DISPONIBILI.map((a) => {
    const attivo = mioProfilo.avatar === a.label;
    return `<button type="button" class="btn-scelta-avatar" data-av="${a.label}" title="${a.nome}" style="flex:1; font-size:22px; padding:6px; border-radius:8px; border:2px solid ${attivo ? "#0284c7" : "#ccc"}; background:${attivo ? "#e0f2fe" : "#f8fafc"}; cursor:pointer;">${a.label}</button>`;
  }).join("");

  const bloccoNomeLingua = soloCambioStanza
    ? ""
    : `
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Nickname Giocatore:</label>
      <input id="reg-nome" type="text" maxlength="15" value="${nickPrecomp}" placeholder="Es. LordMarco" style="width:100%; padding:8px; margin-bottom:8px; box-sizing:border-box;">
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Password Personale (protegge il nick):</label>
      <input id="reg-user-pass" type="password" maxlength="25" value="${uPassPrecomp}" placeholder="Scegli o inserisci la tua password" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Scegli il tuo Avatar:</label>
      <div style="display:flex; gap:6px; margin-bottom:10px;">${bottoniAvatar}</div>
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Lingua Principale (salvata):</label>
      <select id="reg-lingua" style="width:100%; padding:8px; margin-bottom:12px;">
        ${generaOpzioniLingueHTML()}
      </select>
    `;

  const titoloModale = modificaProfilo
    ? "Il tuo Profilo"
    : (soloCambioStanza ? "Cambia o Crea Stanza" : "Benvenuto in Chat Alleanza");

  const btnScaricaHTML = soloCambioStanza
    ? ""
    : `<button id="btn-scarica-accesso" type="button" style="width:100%; padding:9px; margin-bottom:10px; background:#16a34a; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">${ICONA_SCARICA} Scarica File Accesso (.html)</button>`;

  overlay.innerHTML = `
    <div style="background:#fff; color:#111; padding:18px; border-radius:12px; max-width:360px; width:100%; max-height:92vh; overflow-y:auto; box-shadow:0 10px 25px rgba(0,0,0,0.3);">
      <h3 style="margin-top:0; text-align:center;">${titoloModale}</h3>
      ${bloccoNomeLingua}
      <div style="margin-bottom:8px;">
        <label><input type="radio" name="modo-stanza" value="esistente" checked> Entra in stanza</label>
        <label style="margin-left:12px;"><input type="radio" name="modo-stanza" value="nuova"> Crea nuova stanza</label>
      </div>
      <div id="box-esistente">
        <select id="reg-stanza" style="width:100%; padding:8px; margin-bottom:8px;"></select>
      </div>
      <div id="box-nuova" style="display:none;">
        <input id="reg-nuova-nome" type="text" maxlength="25" value="${stanzaPrecomp}" placeholder="Nome Alleanza / Stanza" style="width:100%; padding:8px; margin-bottom:8px; box-sizing:border-box;">
      </div>
      <input id="reg-pass" type="password" maxlength="20" placeholder="Password stanza (opzionale)" style="width:100%; padding:8px; margin-bottom:12px; box-sizing:border-box;">
      ${btnScaricaHTML}
      <div style="display:flex; gap:8px;">
        ${(soloCambioStanza || modificaProfilo) ? '<button id="btn-annulla-modale" type="button" style="flex:1; padding:10px; background:#64748b; color:#fff; border:none; border-radius:6px; cursor:pointer;">Annulla</button>' : ""}
        <button id="btn-entra-chat" type="button" style="flex:2; padding:10px; background:#0284c7; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Entra nella Chat</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  aggiornaTendineStanze();

  let avatarSelezionato = mioProfilo.avatar || AVATAR_DEFAULT;
  overlay.querySelectorAll(".btn-scelta-avatar").forEach((btn) => {
    btn.addEventListener("click", () => {
      avatarSelezionato = btn.dataset.av;
      overlay.querySelectorAll(".btn-scelta-avatar").forEach((b) => {
        b.style.borderColor = "#ccc";
        b.style.background = "#f8fafc";
      });
      btn.style.borderColor = "#0284c7";
      btn.style.background = "#e0f2fe";
    });
  });

  const regL = document.getElementById("reg-lingua");
  if (regL) regL.value = localStorage.getItem("miaLinguaScelta") || mioProfilo.lingua;

  overlay.querySelectorAll('input[name="modo-stanza"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      const isNuova = e.target.value === "nuova";
      document.getElementById("box-esistente").style.display = isNuova ? "none" : "block";
      document.getElementById("box-nuova").style.display = isNuova ? "block" : "none";
    });
  });

  const btnScarica = document.getElementById("btn-scarica-accesso");
  if (btnScarica) {
    btnScarica.addEventListener("click", () => {
      const n = document.getElementById("reg-nome").value.trim();
      const up = document.getElementById("reg-user-pass").value.trim();
      const lg = document.getElementById("reg-lingua").value;
      const isNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
      const st = isNuova ? document.getElementById("reg-nuova-nome").value.trim() : document.getElementById("reg-stanza").value;
      const rp = document.getElementById("reg-pass").value.trim();
      scaricaFileAccesso(n, up, lg, st || "Generale", rp);
    });
  }

  const btnAnnulla = document.getElementById("btn-annulla-modale");
  if (btnAnnulla) {
    btnAnnulla.addEventListener("click", () => {
      if (selectStanza) selectStanza.value = mioProfilo.stanza;
      overlay.remove();
    });
  }

  document.getElementById("btn-entra-chat").addEventListener("click", () => {
    const nome = soloCambioStanza ? mioProfilo.nome : document.getElementById("reg-nome").value.trim();
    const userPass = soloCambioStanza ? mioProfilo.userPass : document.getElementById("reg-user-pass").value.trim();
    const lingua = soloCambioStanza ? mioProfilo.lingua : document.getElementById("reg-lingua").value;
    if (!nome) return alert("Inserisci il tuo nickname.");

    const creaNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
    const stanza = creaNuova
      ? document.getElementById("reg-nuova-nome").value.trim()
      : document.getElementById("reg-stanza").value;
    const password = document.getElementById("reg-pass").value.trim();
    if (!stanza) return alert("Inserisci o seleziona una stanza.");

    mioProfilo.avatar = avatarSelezionato;
    if (!soloCambioStanza && typeof applicaLinguaInterfaccia === "function") {
      applicaLinguaInterfaccia(lingua, false);
    }
    socket.emit("registra_e_entra", { nome, userPass, lingua, avatar: avatarSelezionato, stanza, password, creaNuova });
  });
}

socket.on("ingresso_confermato", ({ nome, userPass, lingua, avatar, stanza }) => {
  const linguaPermanente = localStorage.getItem("miaLinguaScelta") || lingua;
  mioProfilo = {
    registrato: true,
    nome,
    userPass: userPass || "",
    lingua,
    avatar: avatar || mioProfilo.avatar || AVATAR_DEFAULT,
    stanza
  };
  salvaProfiloLocale({ ...mioProfilo, lingua: linguaPermanente });

  const overlay = document.getElementById("modale-registrazione");
  if (overlay) overlay.remove();

  if (inputNick) inputNick.value = nome;
  if (selectLingua) selectLingua.value = lingua;
  if (selectStanza) selectStanza.value = stanza;
  if (boxChat) boxChat.innerHTML = "";
});

socket.on("errore_stanza", (msg) => {
  alert(msg);
  if (selectStanza && mioProfilo.registrato) {
    selectStanza.value = mioProfilo.stanza;
  } else if (!mioProfilo.registrato) {
    mostraFinestraStanza(false);
  }
});

if (btnNuovaStanza) btnNuovaStanza.addEventListener("click", () => mostraFinestraStanza(true, false));

const btnProfilo = document.getElementById("btn-profilo");
if (btnProfilo) btnProfilo.addEventListener("click", () => mostraFinestraStanza(false, true));

const btnCondividi = document.getElementById("btn-condividi");
if (btnCondividi) {
  btnCondividi.addEventListener("click", async () => {
    const stanzaAttuale = mioProfilo.stanza || "Generale";
    const urlInvito = `${window.location.origin}/?stanza=${encodeURIComponent(stanzaAttuale)}`;
    try {
      await navigator.clipboard.writeText(urlInvito);
      alert("Link stanza copiato! Incollalo dove vuoi per invitare.");
    } catch (e) {
      prompt("Copia questo link:", urlInvito);
    }
  });
}

if (selectStanza) {
  selectStanza.addEventListener("change", () => {
    const scelta = selectStanza.value;
    const info = stanzeDisponibili.find((s) => s.nome === scelta);
    if (!info) return;
    let password = "";
    if (info.protetta) {
      password = prompt(`La stanza "${scelta}" è protetta. Inserisci la password:`);
      if (password === null) { selectStanza.value = mioProfilo.stanza; return; }
    }
    socket.emit("registra_e_entra", {
      nome: mioProfilo.nome,
      userPass: mioProfilo.userPass,
      lingua: mioProfilo.lingua,
      avatar: mioProfilo.avatar,
      stanza: scelta,
      password,
      creaNuova: false
    });
  });
}

if (selectLingua) {
  selectLingua.addEventListener("change", (e) => {
    const scelta = e.target.value;
    if (!scelta) return;
    mioProfilo.lingua = scelta;
    sessionStorage.setItem("linguaSessioneTemp", scelta);
    if (mioProfilo.registrato) socket.emit("cambia_lingua", mioProfilo.lingua);
  });
}
