/* chat_core.js - Parte 1: Connessione, salvataggio profilo e ingresso automatico */
const socket = io();
window.socket = socket;

const AVATAR_DEFAULT = String.fromCodePoint(0x1F91D);
const AVATAR_DISPONIBILI = new Array(
  { id: "af", label: String.fromCodePoint(0x1F9D1, 0x1F3FF), nome: "Africa" },
  { id: "as", label: String.fromCodePoint(0x1F9D1, 0x1F3FB), nome: "Asia" },
  { id: "eu", label: String.fromCodePoint(0x1F9D1, 0x1F3FD), nome: "Europa / Americhe" },
  { id: "un", label: AVATAR_DEFAULT, nome: "Alleanza" }
);

function caricaProfiloSalvato() {
  try {
    const raw = localStorage.getItem("chatAlleanzaProfilo");
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.nome) return p;
    }
  } catch (e) {}
  return null;
}

function salvaProfiloLocale(profilo) {
  try {
    localStorage.setItem("chatAlleanzaProfilo", JSON.stringify({
      nome: profilo.nome,
      lingua: profilo.lingua,
      avatar: profilo.avatar || AVATAR_DEFAULT,
      stanza: profilo.stanza || "Generale"
    }));
  } catch (e) {}
}

const profiloSalvato = caricaProfiloSalvato();

let mioProfilo = {
  registrato: false,
  nome: profiloSalvato ? profiloSalvato.nome : "",
  lingua: profiloSalvato ? profiloSalvato.lingua : (typeof rilevaLinguaNatia === "function" ? rilevaLinguaNatia() : "it"),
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

function tentaAutoAccesso() {
  if (autoAccessoEseguito || mioProfilo.registrato) return false;

  const params = new URLSearchParams(window.location.search);
  const nickUrl = (params.get("nick") || "").trim().slice(0, 15);
  const stanzaUrl = (params.get("stanza") || "").trim().slice(0, 25);

  if (nickUrl && stanzaUrl) {
    autoAccessoEseguito = true;
    const esisteGia = stanzeDisponibili.some((s) => s.nome === stanzaUrl);
    socket.emit("registra_e_entra", {
      nome: nickUrl,
      lingua: mioProfilo.lingua,
      avatar: mioProfilo.avatar,
      stanza: stanzaUrl,
      password: "",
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
    socket.emit("registra_e_entra", {
      nome: salvato.nome,
      lingua: salvato.lingua || mioProfilo.lingua,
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

function mostraFinestraStanza(soloCambioStanza = false, modificaProfilo = false) {
  const vecchio = document.getElementById("modale-registrazione");
  if (vecchio) vecchio.remove();

  const params = new URLSearchParams(window.location.search);
  const nickPrecomp = (params.get("nick") || mioProfilo.nome || "").trim();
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
      <div style="text-align:center; margin-bottom:10px;">
        <svg viewBox="0 0 360 140" style="width: 210px; height: 84px; border-radius: 12px; background: #e0f2fe; display: block; margin: 0 auto;">
  <g transform="translate(75, 78)">
    <path d="M -24 45 C -24 20 24 20 24 45 Z" fill="#f59e0b"/>
    <circle cx="0" cy="-8" r="18" fill="#5c3824"/>
    <path d="M -17 -12 C -17 -26 17 -26 17 -12 Z" fill="#1f2937"/>
    <circle cx="-6" cy="-8" r="2" fill="#ffffff"/>
    <circle cx="6" cy="-8" r="2" fill="#ffffff"/>
    <path d="M -5 -1 Q 0 4 5 -1" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round"/>
  </g>
  <g transform="translate(180, 72)">
    <path d="M -26 52 C -26 24 26 24 26 52 Z" fill="#ef4444"/>
    <circle cx="0" cy="-6" r="19" fill="#f3c69f"/>
    <path d="M -19 -10 C -18 -27 18 -27 19 -10 Z" fill="#111827"/>
    <path d="M -8 -7 Q -5 -9 -2 -7" stroke="#111827" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M 2 -7 Q 5 -9 8 -7" stroke="#111827" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M -5 1 Q 0 6 5 1" stroke="#111827" stroke-width="2" fill="none" stroke-linecap="round"/>
  </g>
  <g transform="translate(285, 78)">
    <path d="M -24 45 C -24 20 24 20 24 45 Z" fill="#2563eb"/>
    <circle cx="0" cy="-8" r="18" fill="#fbd3b6"/>
    <path d="M -17 -12 C -15 -27 15 -27 17 -12 Z" fill="#b45309"/>
    <circle cx="-6" cy="-8" r="2" fill="#1e3a8a"/>
    <circle cx="6" cy="-8" r="2" fill="#1e3a8a"/>
    <path d="M -5 -1 Q 0 4 5 -1" stroke="#7c2d12" stroke-width="2" fill="none" stroke-linecap="round"/>
  </g>
  <g transform="translate(180, 22)">
    <rect x="-36" y="-14" width="72" height="24" rx="12" fill="#0284c7"/>
    <polygon points="-6,10 6,10 0,17" fill="#0284c7"/>
    <circle cx="-14" cy="-2" r="3" fill="#ffffff"/>
    <circle cx="0" cy="-2" r="3" fill="#ffffff"/>
    <circle cx="14" cy="-2" r="3" fill="#ffffff"/>
  </g>
</svg>
        <p style="font-size:0.85em; color:#475569; margin:4px 0 0;">Scrivi nella tua lingua, leggi nella tua lingua.</p>
      </div>
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Nome Giocatore / Utente:</label>
      <input id="reg-nome" type="text" maxlength="15" value="${nickPrecomp}" placeholder="Es. LordMarco" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Scegli il tuo Avatar:</label>
      <div style="display:flex; gap:6px; margin-bottom:10px;">${bottoniAvatar}</div>
      <label style="display:block; margin-bottom:4px; font-weight:bold;">Lingua che parli:</label>
      <select id="reg-lingua" style="width:100%; padding:8px; margin-bottom:12px;">
        ${generaOpzioniLingueHTML()}
      </select>
    `;

  const titoloModale = modificaProfilo
    ? "Il tuo Profilo"
    : (soloCambioStanza ? "Cambia o Crea Stanza" : "Benvenuto in Chat Alleanza");

  overlay.innerHTML = `
    <div style="background:#fff; color:#111; padding:20px; border-radius:12px; max-width:360px; width:100%; max-height:92vh; overflow-y:auto; box-shadow:0 10px 25px rgba(0,0,0,0.3);">
      <h3 style="margin-top:0; text-align:center;">${titoloModale}</h3>
      ${bloccoNomeLingua}
      <div style="margin-bottom:10px;">
        <label><input type="radio" name="modo-stanza" value="esistente" checked> Entra in stanza</label>
        <label style="margin-left:12px;"><input type="radio" name="modo-stanza" value="nuova"> Crea nuova stanza</label>
      </div>
      <div id="box-esistente">
        <select id="reg-stanza" style="width:100%; padding:8px; margin-bottom:10px;"></select>
      </div>
      <div id="box-nuova" style="display:none;">
        <input id="reg-nuova-nome" type="text" maxlength="25" value="${stanzaPrecomp}" placeholder="Nome Alleanza / Stanza" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
      </div>
      <input id="reg-pass" type="password" maxlength="20" placeholder="Password stanza (opzionale)" style="width:100%; padding:8px; margin-bottom:14px; box-sizing:border-box;">
      <div style="display:flex; gap:8px;">
        ${(soloCambioStanza || modificaProfilo) ? '<button id="btn-annulla-modale" type="button" style="flex:1; padding:10px; background:#64748b;">Annulla</button>' : ""}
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
  if (regL) {
    regL.value = mioProfilo.lingua;
    regL.addEventListener("change", () => {
      if (regL.value === "__ALTRO__") gestisciSceltaAltraLingua(regL, mioProfilo.lingua);
    });
  }

  overlay.querySelectorAll('input[name="modo-stanza"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      const isNuova = e.target.value === "nuova";
      document.getElementById("box-esistente").style.display = isNuova ? "none" : "block";
      document.getElementById("box-nuova").style.display = isNuova ? "block" : "none";
    });
  });

  const btnAnnulla = document.getElementById("btn-annulla-modale");
  if (btnAnnulla) {
    btnAnnulla.addEventListener("click", () => {
      if (selectStanza) selectStanza.value = mioProfilo.stanza;
      overlay.remove();
    });
  }

  document.getElementById("btn-entra-chat").addEventListener("click", () => {
    const nome = soloCambioStanza ? mioProfilo.nome : document.getElementById("reg-nome").value.trim();
    const lingua = soloCambioStanza ? mioProfilo.lingua : document.getElementById("reg-lingua").value;
    if (!nome) return alert("Inserisci il tuo nome.");

    const creaNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
    const stanza = creaNuova
      ? document.getElementById("reg-nuova-nome").value.trim()
      : document.getElementById("reg-stanza").value;
    const password = document.getElementById("reg-pass").value.trim();

    if (!stanza) return alert("Inserisci o seleziona una stanza.");

    mioProfilo.avatar = avatarSelezionato;
    socket.emit("registra_e_entra", { nome, lingua, avatar: avatarSelezionato, stanza, password, creaNuova });
  });
}

socket.on("ingresso_confermato", ({ nome, lingua, avatar, stanza }) => {
  mioProfilo = {
    registrato: true,
    nome,
    lingua,
    avatar: avatar || mioProfilo.avatar || AVATAR_DEFAULT,
    stanza
  };
  salvaProfiloLocale(mioProfilo);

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
if (btnProfilo) {
  btnProfilo.addEventListener("click", () => mostraFinestraStanza(false, true));
}

const btnCondividi = document.getElementById("btn-condividi");
if (btnCondividi) {
  btnCondividi.addEventListener("click", async () => {
    const urlInvito = `${window.location.origin}/?stanza=${encodeURIComponent(mioProfilo.stanza || "Generale")}`;
    const testoInvito = `Unisciti alla nostra Chat Alleanza Multilingua (stanza "${mioProfilo.stanza || "Generale"}")! Tu scrivi nella tua lingua e io leggo nella mia: ${urlInvito}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Chat Alleanza Multilingua", text: testoInvito, url: urlInvito });
        return;
      } catch (e) {}
    }
    try {
      await navigator.clipboard.writeText(testoInvito);
      alert("Link di invito copiato negli appunti! Incollalo su WhatsApp, Telegram o nella chat del gioco.");
    } catch (e) {
      prompt("Copia e condividi questo link:", urlInvito);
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
    let scelta = e.target.value;
    if (scelta === "__ALTRO__") {
      scelta = gestisciSceltaAltraLingua(selectLingua, mioProfilo.lingua);
      if (!scelta) return;
    }
    mioProfilo.lingua = scelta;
    salvaProfiloLocale(mioProfilo);
    if (mioProfilo.registrato) socket.emit("cambia_lingua", mioProfilo.lingua);
  });
}