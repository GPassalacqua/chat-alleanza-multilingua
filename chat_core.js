/* chat_core.js - Connessione Socket, stato profilo attivo ed eventi stanza */
const socket = io();
window.socket = socket;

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
  if (regStanza) regStanza.innerHTML = opzioniHTML;
}

socket.on("lista_stanze", (elenco) => {
  stanzeDisponibili = elenco;
  aggiornaTendineStanze();
  tentaAutoAccesso();
});

socket.on("stato_amici", (stato) => {
  statoAmiciOnline = stato || new Array();
  if (typeof aggiornaBarraAmiciUI === "function") aggiornaBarraAmiciUI();
});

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
  if (typeof richiediStatoAmici === "function") richiediStatoAmici();
});

socket.on("errore_stanza", (msg) => {
  alert(msg);
  if (selectStanza && mioProfilo.registrato) {
    selectStanza.value = mioProfilo.stanza;
  } else if (!mioProfilo.registrato && typeof mostraFinestraStanza === "function") {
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
      browserId: ottieniBrowserId(),
      lingua: mioProfilo.lingua,
      avatar: mioProfilo.avatar,
      cambiaAvatar: false,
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