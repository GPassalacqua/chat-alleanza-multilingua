/* chat_ui.js - Interfaccia, audio, tema, barra amici e utenti online */
let audioAttivo = localStorage.getItem("audioChatAttivo") !== "0";
let temaScuroAttivo = localStorage.getItem("temaScuroChat") === "1";

function aggiornaTraduzioniUI() {
  if (typeof applicaLinguaInterfaccia === "function") applicaLinguaInterfaccia();
}

function suonaNotifica(isSussurro = false) {
  if (!audioAttivo) return;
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
    if (isSussurro) { tono(660, 0, 0.14); tono(880, 0.16, 0.18); }
    else { tono(520, 0, 0.15); }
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
  const btnCopia = ` <span style="cursor:pointer; margin-left:4px;" onclick="copiaTestoChat(this, '${msgSicuro}')">${iconaCopia}</span>`;
  const extra = originaleEN ? ` <span style="cursor:pointer;" onclick="alert('EN:\\n${originaleEN.replace(/'/g, "\\'")}')">${lente}</span>` : "";
  const stile = isSussurro ? ' style="color:#6f42c1; background:#f8f0ff; padding:3px 6px; border-radius:4px;"' : "";
  const clickRispondi = (isSussurro && replyId) ? ` onclick="impostaSussurro('${replyId}', '${replyNome.replace(/'/g, "\\'")}')" style="cursor:pointer; text-decoration:underline;"` : "";
  boxChat.innerHTML += `<p${stile}><b${clickRispondi}>${chi}:</b> ${messaggio}${btnCopia}${extra}</p>`;
  boxChat.scrollTop = boxChat.scrollHeight;
}

socket.on("errore_chat", (msg) => alert(msg));

socket.on("avviso_stanza", (testoAvviso) => {
  if (!boxChat) return;
  const riga = document.createElement("p");
  riga.style.cssText = "margin:6px 0; font-size:0.85em; color:#666; font-style:italic;";
  riga.textContent = "\u2022 " + testoAvviso;
  boxChat.appendChild(riga);
  boxChat.scrollTop = boxChat.scrollHeight;
});

socket.on("utenti_stanza", (listaUtenti) => {
  const boxUtenti = document.getElementById("utenti-online");
  const iconaMsg = String.fromCodePoint(0x1F4AC);
  if (destinatarioSussurro && !listaUtenti.some((u) => u.id === destinatarioSussurro.id)) annullaSussurro();

  const nomiHTML = listaUtenti.map((u) => {
    const av = u.avatar ? u.avatar + " " : "";
    if (u.id === socket.id) return `<b>${av}${u.nome} (${u.lingua.toUpperCase()})</b>`;
    const nomeSicuro = u.nome.replace(/'/g, "\\'");
    const giaAmico = typeof listaAmici !== "undefined" && listaAmici.some((a) => a.toLowerCase() === u.nome.toLowerCase());
    const btnAmico = giaAmico ? "" : `<button type="button" title="Aggiungi agli amici" onclick="aggiungiAmico('${nomeSicuro}')" style="width:auto; padding:1px 6px; margin-left:3px; font-size:0.8em; background:#16a34a; border-radius:4px;">+</button>`;
    return `<span style="display:inline-block; margin-right:6px;"><span onclick="impostaSussurro('${u.id}', '${nomeSicuro}')" style="cursor:pointer; text-decoration:underline; color:#0056b3;">${iconaMsg} ${av}${u.nome} (${u.lingua.toUpperCase()})</span>${btnAmico}</span>`;
  });

  altriUtentiPresenti = listaUtenti.length > 1;
  if (boxUtenti) {
    if (altriUtentiPresenti) {
      boxUtenti.innerHTML = `<b data-ui>Online nella stanza</b> <b>"${mioProfilo.stanza}" (${listaUtenti.length}):</b> ${nomiHTML.join(" ")}`;
      boxUtenti.style.borderColor = "#28a745";
    } else {
      boxUtenti.innerHTML = `<b data-ui>Sei solo nella stanza:</b> <b>"${mioProfilo.stanza}".</b> <span data-ui>Attendi altri alleati prima di scrivere.</span>`;
      boxUtenti.style.borderColor = "#dc3545";
    }
  }
  if (inputMessaggio) {
    inputMessaggio.disabled = !altriUtentiPresenti;
    delete inputMessaggio.dataset.origPhIt;
    inputMessaggio.setAttribute("data-ui-ph", "");
    inputMessaggio.placeholder = altriUtentiPresenti ? "Scrivi un messaggio... (Ctrl+Spazio per non tradurre)" : "In attesa di altri giocatori nella stanza...";
  }
  if (btnInvia) btnInvia.disabled = !altriUtentiPresenti;
  if (typeof richiediStatoAmici === "function") richiediStatoAmici();
  aggiornaTraduzioniUI();
});

function applicaTema() {
  document.body.style.backgroundColor = temaScuroAttivo ? "#181a1b" : "#f4f4f9";
  document.body.style.color = temaScuroAttivo ? "#e8e6e3" : "#111111";
  const box = document.querySelector(".box");
  if (box) box.style.backgroundColor = temaScuroAttivo ? "#222526" : "#ffffff";
  if (boxChat) {
    boxChat.style.backgroundColor = temaScuroAttivo ? "#1a1c1d" : "#fafafa";
    boxChat.style.borderColor = temaScuroAttivo ? "#444" : "#ccc";
  }
  const btnTema = document.getElementById("btn-tema-scuro");
  if (btnTema) {
    delete btnTema.dataset.origIt;
    btnTema.textContent = temaScuroAttivo ? "Tema Chiaro" : "Tema Scuro";
    aggiornaTraduzioniUI();
  }
}

if (btnInvia) btnInvia.addEventListener("click", inviaMessaggio);
if (inputMessaggio) {
  inputMessaggio.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.code === "Space") { e.preventDefault(); inserisciMarcatoreNonTradurre(inputMessaggio); return; }
    if (e.key === "Enter") { e.preventDefault(); inviaMessaggio(); }
  });
}

window.addEventListener("DOMContentLoaded", () => {
  aggiornaEtichettaIoParlo();
  popolaSelectLingue(mioProfilo.lingua);

  let pannelloAmici = document.getElementById("pannello-amici");
  if (!pannelloAmici && boxChat) {
    pannelloAmici = document.createElement("div");
    pannelloAmici.id = "pannello-amici";
    pannelloAmici.style.cssText = "padding:6px 10px; margin:8px 0; border:1px solid #cbd5e1; border-radius:6px; font-size:0.9em;";
    pannelloAmici.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;"><b data-ui>I tuoi Amici:</b><button type="button" id="btn-aggiungi-amico-manuale" style="width:auto; padding:2px 8px; font-size:0.8em; background:#0284c7; border-radius:4px;">+ Aggiungi</button></div><div id="box-lista-amici"></div>`;
    boxChat.parentNode.insertBefore(pannelloAmici, boxChat);
    document.getElementById("btn-aggiungi-amico-manuale").addEventListener("click", () => {
      const nome = prompt("Inserisci il nickname dell'amico da salvare:");
      if (nome && typeof aggiungiAmico === "function") aggiungiAmico(nome);
    });
    if (typeof aggiornaBarraAmiciUI === "function") aggiornaBarraAmiciUI();
  }

  let boxUtenti = document.getElementById("utenti-online");
  if (!boxUtenti && boxChat) {
    boxUtenti = document.createElement("div");
    boxUtenti.id = "utenti-online";
    boxUtenti.style.cssText = "padding:8px 10px; margin:8px 0; border:1px solid #ccc; border-radius:6px; font-size:0.9em;";
    boxChat.parentNode.insertBefore(boxUtenti, boxChat);
  }

  if (btnNuovaStanza && !document.getElementById("btn-tema-scuro")) {
    const btnTema = document.createElement("button");
    btnTema.id = "btn-tema-scuro";
    btnTema.type = "button";
    btnTema.setAttribute("data-ui", "");
    btnTema.addEventListener("click", () => { temaScuroAttivo = !temaScuroAttivo; localStorage.setItem("temaScuroChat", temaScuroAttivo ? "1" : "0"); applicaTema(); });
    btnNuovaStanza.parentNode.insertBefore(btnTema, btnNuovaStanza.nextSibling);

    const btnAudio = document.createElement("button");
    btnAudio.id = "btn-audio-chat";
    btnAudio.type = "button";
    btnAudio.setAttribute("data-ui", "");
    btnAudio.textContent = audioAttivo ? "Audio ON" : "Muto";
    btnAudio.addEventListener("click", () => {
      audioAttivo = !audioAttivo;
      localStorage.setItem("audioChatAttivo", audioAttivo ? "1" : "0");
      delete btnAudio.dataset.origIt;
      btnAudio.textContent = audioAttivo ? "Audio ON" : "Muto";
      aggiornaTraduzioniUI();
      if (audioAttivo) suonaNotifica(false);
    });
    btnTema.parentNode.insertBefore(btnAudio, btnTema.nextSibling);
  }

  if (boxChat && !document.getElementById("banner-ordini")) {
    const banner = document.createElement("div");
    banner.id = "banner-ordini";
    banner.style.cssText = "padding:8px 10px; margin:8px 0; border-left:4px solid #0066cc; background:rgba(0,102,204,0.12); border-radius:4px; font-size:0.9em; display:flex; justify-content:space-between; align-items:center; gap:8px;";
    banner.innerHTML = `<span id="testo-ordine-alleanza" data-ui style="font-style:italic;">Nessun ordine fissato nella stanza.</span><span style="white-space:nowrap;"><button type="button" data-ui onclick="chiediNuovoOrdine()" style="width:auto; padding:4px 8px; cursor:pointer;">Fissa Ordine</button><button id="btn-rimuovi-ordine" type="button" onclick="socket.emit('imposta_ordine', null)" style="display:none; width:auto; padding:4px 8px; cursor:pointer; margin-left:4px;">X</button></span>`;
    boxChat.parentNode.insertBefore(banner, boxChat);
  }

  applicaTema();
  aggiornaTraduzioniUI();
  if (!tentaAutoAccesso() && typeof mostraFinestraStanza === "function") mostraFinestraStanza(false);
});