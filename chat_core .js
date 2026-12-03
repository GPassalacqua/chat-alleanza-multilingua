/* chat_core.js - Connessione, stanze e ingresso automatico */
const socket = io();
window.socket = socket;

let mioProfilo = {
  registrato: false,
  nome: "",
  lingua: (typeof rilevaLinguaNatia === "function" ? rilevaLinguaNatia() : "it"),
  stanza: "Generale"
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

function tentaAutoAccessoDaURL() {
  if (autoAccessoEseguito || mioProfilo.registrato) return false;
  const params = new URLSearchParams(window.location.search);
  const nickUrl = (params.get("nick") || "").trim().slice(0, 15);
  const stanzaUrl = (params.get("stanza") || "").trim().slice(0, 25);
  if (!nickUrl || !stanzaUrl) return false;

  autoAccessoEseguito = true;
  const esisteGia = stanzeDisponibili.some((s) => s.nome === stanzaUrl);
  socket.emit("registra_e_entra", {
    nome: nickUrl,
    lingua: mioProfilo.lingua,
    stanza: stanzaUrl,
    password: "",
    creaNuova: !esisteGia
  });
  return true;
}

socket.on("lista_stanze", (elenco) => {
  stanzeDisponibili = elenco;
  aggiornaTendineStanze();
  tentaAutoAccessoDaURL();
});
/* chat_core.js - Parte 2 (Modale e gestione stanze) */
function mostraFinestraStanza(soloCambioStanza = false) {
  const vecchio = document.getElementById("modale-registrazione");
  if (vecchio) vecchio.remove();

  const params = new URLSearchParams(window.location.search);
  const nickPrecomp = (params.get("nick") || "").trim();
  const stanzaPrecomp = (params.get("stanza") || "").trim();

  const overlay = document.createElement("div");
  overlay.id = "modale-registrazione";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.75); display:flex; align-items:center; justify-content:center; z-index:9999;";

  const bloccoNomeLingua = soloCambioStanza
    ? ""
    : `
      <label style="display:block; margin-bottom:4px;">Nome Giocatore:</label>
      <input id="reg-nome" type="text" maxlength="15" value="${nickPrecomp}" placeholder="Es. LordMarco" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
      <label style="display:block; margin-bottom:4px;">Lingua che parli:</label>
      <select id="reg-lingua" style="width:100%; padding:8px; margin-bottom:12px;">
        ${generaOpzioniLingueHTML()}
      </select>
    `;

  overlay.innerHTML = `
    <div style="background:#fff; color:#111; padding:20px; border-radius:10px; max-width:350px; width:90%;">
      <h3 style="margin-top:0;">${soloCambioStanza ? "Cambia o Crea Stanza Alleanza" : "Ingresso Chat Alleanza"}</h3>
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
        ${soloCambioStanza ? '<button id="btn-annulla-modale" type="button" style="flex:1; padding:10px;">Annulla</button>' : ""}
        <button id="btn-entra-chat" type="button" style="flex:2; padding:10px; background:#0066cc; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Conferma</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  aggiornaTendineStanze();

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

  if (soloCambioStanza) {
    document.getElementById("btn-annulla-modale").addEventListener("click", () => {
      if (selectStanza) selectStanza.value = mioProfilo.stanza;
      overlay.remove();
    });
  }

  document.getElementById("btn-entra-chat").addEventListener("click", () => {
    const nome = soloCambioStanza ? mioProfilo.nome : document.getElementById("reg-nome").value.trim();
    const lingua = soloCambioStanza ? mioProfilo.lingua : document.getElementById("reg-lingua").value;
    if (!nome) return alert("Inserisci il nome giocatore.");

    const creaNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
    const stanza = creaNuova
      ? document.getElementById("reg-nuova-nome").value.trim()
      : document.getElementById("reg-stanza").value;
    const password = document.getElementById("reg-pass").value.trim();

    if (!stanza) return alert("Inserisci o seleziona una stanza.");

    socket.emit("registra_e_entra", { nome, lingua, stanza, password, creaNuova });
  });
}

socket.on("ingresso_confermato", ({ nome, lingua, stanza }) => {
  mioProfilo = { registrato: true, nome, lingua, stanza };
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

if (btnNuovaStanza) btnNuovaStanza.addEventListener("click", () => mostraFinestraStanza(true));

if (selectStanza) {
  selectStanza.addEventListener("change", () => {
    const scelta = selectStanza.value;
    const info = stanzeDisponibili.find((s) => s.nome === scelta);
    if (!info) return;
    let password = "";
    if (info.protetta) {
      password = prompt(`La stanza "${scelta}" \u00E8 protetta. Inserisci la password:`);
      if (password === null) { selectStanza.value = mioProfilo.stanza; return; }
    }
    socket.emit("registra_e_entra", { nome: mioProfilo.nome, lingua: mioProfilo.lingua, stanza: scelta, password, creaNuova: false });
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
    if (mioProfilo.registrato) socket.emit("cambia_lingua", mioProfilo.lingua);
  });
}
