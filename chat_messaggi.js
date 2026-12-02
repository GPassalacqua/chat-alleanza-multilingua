/* chat_messaggi.js - Invio/ricezione, traduzioni, sussurri e ordini */
let altriUtentiPresenti = false;
let destinatarioSussurro = null;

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
    input.selectionStart = input.selectionEnd = start + ins.length - 2;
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
    ris = ris.replace(new RegExp(`__T${idx}__`, "gi"), parola);
  });
  return ris;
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
    socket.emit("messaggio_privato", { destinatarioId: destinatarioSussurro.id, testoUniversale, terminiProtetti: termini });
  } else {
    aggiungiRiga(mioProfilo.nome + " (Tu)", pulitoLocale);
    socket.emit("messaggio_universale", { mittente: mioProfilo.nome, stanza: mioProfilo.stanza, testoUniversale, terminiProtetti: termini });
  }
}

socket.on("nuovo_messaggio", async (pacchetto) => {
  let tradotto = pacchetto.testoUniversale;
  if (typeof traduciTesto === "function") tradotto = await traduciTesto(pacchetto.testoUniversale, "en", mioProfilo.lingua);
  if (Array.isArray(pacchetto.terminiProtetti) && pacchetto.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, pacchetto.terminiProtetti);
  }
  aggiungiRiga(pacchetto.mittente, tradotto, pacchetto.testoUniversale);
  if (typeof suonaNotifica === "function") suonaNotifica(false);
});

socket.on("nuovo_sussurro", async (pacchetto) => {
  let tradotto = pacchetto.testoUniversale;
  if (typeof traduciTesto === "function") tradotto = await traduciTesto(pacchetto.testoUniversale, "en", mioProfilo.lingua);
  if (Array.isArray(pacchetto.terminiProtetti) && pacchetto.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, pacchetto.terminiProtetti);
  }
  aggiungiRiga(`[Sussurro da ${pacchetto.mittente}]`, tradotto, pacchetto.testoUniversale, true, pacchetto.mittenteId, pacchetto.mittente);
  if (typeof suonaNotifica === "function") suonaNotifica(true);
});

async function chiediNuovoOrdine() {
  if (!mioProfilo.registrato) return;
  const testo = prompt("Scrivi l'ordine di alleanza da fissare in alto (usa {{parola}} per nomi o coordinate da non tradurre):");
  if (testo === null) return;
  const pulito = testo.trim();
  if (!pulito) { socket.emit("imposta_ordine", null); return; }

  const { testoConSegnaposto, termini } = estraiTerminiProtetti(pulito);
  let testoUniversale = testoConSegnaposto;
  if (typeof traduciTesto === "function") testoUniversale = await traduciTesto(testoConSegnaposto, mioProfilo.lingua, "en");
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
  if (typeof traduciTesto === "function") tradotto = await traduciTesto(ordine.testoUniversale, "en", mioProfilo.lingua);
  if (Array.isArray(ordine.terminiProtetti) && ordine.terminiProtetti.length > 0) {
    tradotto = ripristinaTerminiProtetti(tradotto, ordine.terminiProtetti);
  }
  testoSpan.innerHTML = `<b>[Ordine di ${ordine.autore}]:</b> ${tradotto}`;
  if (btnRim) btnRim.style.display = "inline-block";
});
