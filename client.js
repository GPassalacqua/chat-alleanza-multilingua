/* Client.js */

const socket = io();
window.socket = socket;


let mioProfilo = {
  registrato: false,
  nome: "",
  lingua: "it",
  stanza: "Generale"
};

let stanzeDisponibili = new Array();
let altriUtentiPresenti = false;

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

socket.on("lista_stanze", (elenco) => {
  stanzeDisponibili = elenco;
  aggiornaTendineStanze();
});

function mostraFinestraStanza(soloCambioStanza = false) {
  const vecchio = document.getElementById("modale-registrazione");
  if (vecchio) vecchio.remove();

  const overlay = document.createElement("div");
  overlay.id = "modale-registrazione";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.75); display:flex; align-items:center; justify-content:center; z-index:9999;";

  const bloccoNomeLingua = soloCambioStanza
    ? ""
    : `
      <label style="display:block; margin-bottom:4px;">Nome Giocatore:</label>
      <input id="reg-nome" type="text" maxlength="15" placeholder="Es. LordMarco" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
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
        <input id="reg-nuova-nome" type="text" maxlength="25" placeholder="Nome Alleanza / Stanza" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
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
  }
});

let destinatarioSussurro = null; // { id, nome } oppure null

function impostaSussurro(id, nome) {
  destinatarioSussurro = { id, nome };
  let barra = document.getElementById("barra-sussurro");
  if (!barra && inputMessaggio) {
    barra = document.createElement("div");
    barra.id = "barra-sussurro";
    barra.style.cssText = "background:#fff3cd; color:#856404; border:1px solid #ffeeba; padding:6px 10px; border-radius:6px; margin-bottom:6px; font-size:0.85em; display:flex; justify-content:space-between; align-items:center;";
    inputMessaggio.parentNode.parentNode.insertBefore(barra, inputMessaggio.parentNode);
  }
  if (barra) {
    barra.style.display = "flex";
    barra.innerHTML = `<span><b>Sussurro privato a ${nome}</b> (solo lui legger\u00E0)</span><button type="button" onclick="annullaSussurro()" style="cursor:pointer;">Annulla</button>`;
  }
  if (inputMessaggio) inputMessaggio.focus();
}

function annullaSussurro() {
  destinatarioSussurro = null;
  const barra = document.getElementById("barra-sussurro");
  if (barra) barra.style.display = "none";
}

socket.on("utenti_stanza", (listaUtenti) => {
  const boxUtenti = document.getElementById("utenti-online");
  const iconaMsg = String.fromCodePoint(0x1F4AC);

  // Se il giocatore a cui stavi sussurrando \u00E8 uscito, chiude il sussurro
  if (destinatarioSussurro && !listaUtenti.some((u) => u.id === destinatarioSussurro.id)) {
    annullaSussurro();
  }

  const nomiHTML = listaUtenti.map((u) => {
    if (u.id === socket.id) {
      return `<b>${u.nome} (${u.lingua.toUpperCase()}) [Tu]</b>`;
    }
    return `<span onclick="impostaSussurro('${u.id}', '${u.nome.replace(/'/g, "\\'")}')" title="Clicca per inviare un messaggio privato" style="cursor:pointer; text-decoration:underline; color:#0056b3;">${iconaMsg} ${u.nome} (${u.lingua.toUpperCase()})</span>`;
  });

  altriUtentiPresenti = listaUtenti.length > 1;

  if (boxUtenti) {
    if (altriUtentiPresenti) {
      boxUtenti.innerHTML = `<b>Online in "${mioProfilo.stanza}" (${listaUtenti.length}):</b> ${nomiHTML.join(", ")} <span style="font-size:0.8em; color:#666;">(clicca su un nome per sussurrare)</span>`;
      boxUtenti.style.borderColor = "#28a745";
    } else {
      boxUtenti.innerHTML = `<b>Sei solo in "${mioProfilo.stanza}".</b> Attendi altri alleati prima di scrivere.`;
      boxUtenti.style.borderColor = "#dc3545";
    }
  }

  if (inputMessaggio) {
    inputMessaggio.disabled = !altriUtentiPresenti;
    inputMessaggio.placeholder = altriUtentiPresenti
      ? `Scrivi in ${mioProfilo.lingua.toUpperCase()}... (Ctrl+Spazio per non tradurre)`
      : "In attesa di altri giocatori nella stanza...";
  }
  if (btnInvia) btnInvia.disabled = !altriUtentiPresenti;
});

function inserisciMarcatoreNonTradurre(input) {
  const start = input.selectionStart;
  const end = input.selectionEnd;
  const val = input.value;

  if (start !== end) {
    const sel = val.slice(start, end);
    input.value = val.slice(0, start) + `{{${sel}}}` + val.slice(end);
    input.selectionStart = input.selectionEnd = end + 4;
  } else {
    const prima = val.slice(0, start);
    const dopo = val.slice(end);
    const spazio = prima.length > 0 && !prima.endsWith(" ") ? " " : "";
    const ins = `${spazio}{{}}`;
    input.value = prima + ins + dopo;
    const pos = start + ins.length - 2;
    input.selectionStart = input.selectionEnd = pos;
  }
}

function estraiTerminiProtetti(testo) {
  const termini = new Array();
  const testoConSegnaposto = testo.replace(/\{\{([^}]+)\}\}/g, (match, parola) => {
    const idx = termini.length;
    termini.push(parola);
    return `__T${idx}__`;
  });
  return { testoConSegnaposto, termini };
}

function ripristinaTerminiProtetti(testoTradotto, termini) {
  let ris = testoTradotto;
  termini.forEach((parola, idx) => {
    const regex = new RegExp(`__T${idx}__`, "gi");
    ris = ris.replace(regex, parola);
  });
  return ris;
}

if (btnNuovaStanza) {
  btnNuovaStanza.addEventListener("click", () => mostraFinestraStanza(true));
}

if (selectStanza) {
  selectStanza.addEventListener("change", () => {
    const scelta = selectStanza.value;
    const info = stanzeDisponibili.find((s) => s.nome === scelta);
    if (!info) return;

    let password = "";
    if (info.protetta) {
      password = prompt(`La stanza "${scelta}" \u00E8 protetta. Inserisci la password:`);
      if (password === null) {
        selectStanza.value = mioProfilo.stanza;
        return;
      }
    }
    socket.emit("registra_e_entra", {
      nome: mioProfilo.nome,
      lingua: mioProfilo.lingua,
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
    if (mioProfilo.registrato) socket.emit("cambia_lingua", mioProfilo.lingua);
  });
}

async function inviaMessaggio() {
  if (!mioProfilo.registrato || !altriUtentiPresenti) return;
  const testoOrig = inputMessaggio.value.trim();
  if (!testoOrig) return;

  inputMessaggio.value = "";
  const pulitoLocale = testoOrig.replace(/\{\{([^}]+)\}\}/g, "$1");

  const { testoConSegnaposto, termini } = estraiTerminiProtetti(testoOrig);
  let testoUniversale = testoConSegnaposto;
  if (typeof traduciTesto === "function") {
    testoUniversale = await traduciTesto(testoConSegnaposto, mioProfilo.lingua, "en");
  }

  if (destinatarioSussurro) {
    aggiungiRiga(`[Sussurro a ${destinatarioSussurro.nome}]`, pulitoLocale, null, true);
    socket.emit("messaggio_privato", {
      destinatarioId: destinatarioSussurro.id,
      testoUniversale,
      terminiProtetti: termini
    });
  } else {
    aggiungiRiga(mioProfilo.nome + " (Tu)", pulitoLocale);
    socket.emit("messaggio_universale", {
      mittente: mioProfilo.nome,
      stanza: mioProfilo.stanza,
      testoUniversale,
      terminiProtetti: termini
    });
  }
}

socket.on("nuovo_messaggio", async (pacchetto) => {
  let tradotto = pacchetto.testoUniversale;
  if (typeof traduciTesto === "function") {
    tradotto = await traduciTesto(pacchetto.testoUniversale, "en", mioProfilo.lingua);
  }
  if (Array.isArray(pacchetto.terminiProtetti) && pacchetto.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, pacchetto.terminiProtetti);
  }
  aggiungiRiga(pacchetto.mittente, tradotto, pacchetto.testoUniversale);
  suonaNotifica(false);
});

socket.on("nuovo_sussurro", async (pacchetto) => {
  let tradotto = pacchetto.testoUniversale;
  if (typeof traduciTesto === "function") {
    tradotto = await traduciTesto(pacchetto.testoUniversale, "en", mioProfilo.lingua);
  }
  if (Array.isArray(pacchetto.terminiProtetti) && pacchetto.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, pacchetto.terminiProtetti);
  }
  aggiungiRiga(`[Sussurro da ${pacchetto.mittente}]`, tradotto, pacchetto.testoUniversale, true, pacchetto.mittenteId, pacchetto.mittente);
});

let audioAttivo = localStorage.getItem("audioChatAttivo") !== "0";
function suonaNotifica(isSussurro = false) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const tono = (freq, inizio, durata) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + inizio);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + inizio);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inizio + durata);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + inizio);
      osc.stop(ctx.currentTime + inizio + durata);
    };

    if (isSussurro) {
      tono(660, 0, 0.14);
      tono(880, 0.16, 0.18);
    } else {
      tono(520, 0, 0.15);
    }
  } catch {}
}

function copiaTestoChat(btn, testo) {
  navigator.clipboard.writeText(testo).then(() => {
    const vecchia = btn.textContent;
    btn.textContent = String.fromCodePoint(0x2705);
    setTimeout(() => { btn.textContent = vecchia; }, 1200);
  });
}

function aggiungiRiga(chi, messaggio, originaleEN = null, isSussurro = false, replyId = null, replyNome = null) {
  if (!boxChat) return;
  const lente = String.fromCodePoint(0x1F50D);
  const iconaCopia = String.fromCodePoint(0x1F4CB);
  const msgSicuro = messaggio.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

  const btnCopia = ` <span title="Copia messaggio" style="cursor:pointer; margin-left:4px;" onclick="copiaTestoChat(this, '${msgSicuro}')">${iconaCopia}</span>`;
  const extra = originaleEN
    ? ` <span title="Originale (EN): ${originaleEN}" style="cursor:pointer;" onclick="alert('Testo universale (EN):\\n${originaleEN.replace(/'/g, "\\'")}')">${lente}</span>`
    : "";
  const stile = isSussurro ? ' style="color:#6f42c1; background:#f8f0ff; padding:3px 6px; border-radius:4px;"' : "";
  const clickRispondi = (isSussurro && replyId)
    ? ` onclick="impostaSussurro('${replyId}', '${replyNome.replace(/'/g, "\\'")}')" title="Clicca per rispondere in privato" style="cursor:pointer; text-decoration:underline;"`
    : "";

  boxChat.innerHTML += `<p${stile}><b${clickRispondi}>${chi}:</b> ${messaggio}${btnCopia}${extra}</p>`;
  boxChat.scrollTop = boxChat.scrollHeight;
}


socket.on("errore_chat", (msg) => alert(msg));

socket.on("avviso_stanza", (testoAvviso) => {
  if (!boxChat) return;
  const riga = document.createElement("p");
  riga.style.cssText = "margin:6px 0; font-size:0.85em; color:#666; font-style:italic;";
  riga.textContent = `\u2022 ${testoAvviso}`;
  boxChat.appendChild(riga);
  boxChat.scrollTop = boxChat.scrollHeight;
});

let temaScuroAttivo = localStorage.getItem("temaScuroChat") === "1";

function applicaTema() {
  document.body.style.backgroundColor = temaScuroAttivo ? "#181a1b" : "#ffffff";
  document.body.style.color = temaScuroAttivo ? "#e8e6e3" : "#111111";
  if (boxChat) {
    boxChat.style.backgroundColor = temaScuroAttivo ? "#222526" : "#ffffff";
    boxChat.style.borderColor = temaScuroAttivo ? "#444" : "#ccc";
  }
  const btnTema = document.getElementById("btn-tema-scuro");
  if (btnTema) {
    btnTema.textContent = temaScuroAttivo ? "Tema Chiaro" : "Tema Scuro";
  }
}

async function chiediNuovoOrdine() {
  if (!mioProfilo.registrato) return;
  const testo = prompt(
    "Scrivi l'ordine di alleanza da fissare in alto (usa {{parola}} per nomi o coordinate da non tradurre):"
  );
  if (testo === null) return;
  const pulito = testo.trim();
  if (!pulito) {
    socket.emit("imposta_ordine", null);
    return;
  }

  const { testoConSegnaposto, termini } = estraiTerminiProtetti(pulito);
  let testoUniversale = testoConSegnaposto;
  if (typeof traduciTesto === "function") {
    testoUniversale = await traduciTesto(testoConSegnaposto, mioProfilo.lingua, "en");
  }
  socket.emit("imposta_ordine", { testoUniversale, terminiProtetti: termini });
}

socket.on("aggiorna_ordine", async (ordine) => {
  const testoSpan = document.getElementById("testo-ordine-alleanza");
  const btnRim = document.getElementById("btn-rimuovi-ordine");
  if (!testoSpan) return;

  if (!ordine) {
    testoSpan.innerHTML = "<i>Nessun ordine fissato nella stanza.</i>";
    if (btnRim) btnRim.style.display = "none";
    return;
  }

  let tradotto = ordine.testoUniversale;
  if (typeof traduciTesto === "function") {
    tradotto = await traduciTesto(ordine.testoUniversale, "en", mioProfilo.lingua);
  }
  if (Array.isArray(ordine.terminiProtetti) && ordine.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, ordine.terminiProtetti);
  }
  testoSpan.innerHTML = `<b>[Ordine di ${ordine.autore}]:</b> ${tradotto}`;
  if (btnRim) btnRim.style.display = "inline-block";
});

if (btnInvia) btnInvia.addEventListener("click", inviaMessaggio);
if (inputMessaggio) {
  inputMessaggio.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.code === "Space") {
      e.preventDefault();
      inserisciMarcatoreNonTradurre(inputMessaggio);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      inviaMessaggio();
    }
  });
}

window.addEventListener("DOMContentLoaded", () => {
  aggiornaEtichettaIoParlo();
  popolaSelectLingue(mioProfilo.lingua);

  let boxUtenti = document.getElementById("utenti-online");
  if (!boxUtenti && boxChat) {
    boxUtenti = document.createElement("div");
    boxUtenti.id = "utenti-online";
    boxUtenti.style.cssText = "padding:8px 12px; margin:10px 0; border:1px solid #ccc; border-radius:6px; font-size:0.9em;";
    boxChat.parentNode.insertBefore(boxUtenti, boxChat);
  }

  if (btnNuovaStanza && !document.getElementById("btn-tema-scuro")) {
    const btnTema = document.createElement("button");
    btnTema.id = "btn-tema-scuro";
    btnTema.type = "button";
    btnTema.style.marginLeft = "6px";
    btnTema.addEventListener("click", () => {
      temaScuroAttivo = !temaScuroAttivo;
      localStorage.setItem("temaScuroChat", temaScuroAttivo ? "1" : "0");
      applicaTema();
    });
    btnNuovaStanza.parentNode.insertBefore(btnTema, btnNuovaStanza.nextSibling);
        const btnAudio = document.createElement("button");
    btnAudio.id = "btn-audio-chat";
    btnAudio.type = "button";
    btnAudio.style.marginLeft = "6px";
    btnAudio.textContent = audioAttivo ? "Audio ON" : "Muto";
    btnAudio.addEventListener("click", () => {
      audioAttivo = !audioAttivo;
      localStorage.setItem("audioChatAttivo", audioAttivo ? "1" : "0");
      btnAudio.textContent = audioAttivo ? "Audio ON" : "Muto";
      if (audioAttivo) suonaNotifica(false);
    });
    btnTema.parentNode.insertBefore(btnAudio, btnTema.nextSibling);
  }

  if (boxChat && !document.getElementById("banner-ordini")) {
    const banner = document.createElement("div");
    banner.id = "banner-ordini";
    banner.style.cssText = "padding:8px 12px; margin:8px 0; border-left:4px solid #0066cc; background:rgba(0,102,204,0.12); border-radius:4px; font-size:0.9em; display:flex; justify-content:space-between; align-items:center; gap:8px;";
    banner.innerHTML = `
      <span id="testo-ordine-alleanza"><i>Nessun ordine fissato nella stanza.</i></span>
      <span style="white-space:nowrap;">
        <button type="button" onclick="chiediNuovoOrdine()" style="cursor:pointer;">Fissa Ordine</button>
        <button id="btn-rimuovi-ordine" type="button" onclick="socket.emit('imposta_ordine', null)" style="display:none; cursor:pointer; margin-left:4px;">X</button>
      </span>
    `;
    boxChat.parentNode.insertBefore(banner, boxChat);
  }

  if (inputMessaggio && !document.getElementById("hint-ctrl-spazio")) {
    const hint = document.createElement("div");
    hint.id = "hint-ctrl-spazio";
    hint.style.cssText = "font-size:0.8em; color:#666; margin-top:4px;";
    hint.innerHTML = "Premi <b>Ctrl + Spazio</b> prima di una parola per racchiuderla tra <b>{{ }}</b> e non tradurla.";
    const rigaInput = inputMessaggio.parentNode;
    rigaInput.parentNode.insertBefore(hint, rigaInput.nextSibling);
  }

  applicaTema();
  mostraFinestraStanza(false);
});




