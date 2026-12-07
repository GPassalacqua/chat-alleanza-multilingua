/* server.js - Server principale, stanze, controllo browser, avatar e messaggi */
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { utentiRegistrati, salvaUtentiDB } = require("./server_db");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const AVATAR_DEFAULT = String.fromCodePoint(0x1F91D);
app.use(express.static(__dirname));

const utentiConnessi = new Map();
const stanzeAttive = new Map();
stanzeAttive.set("Generale", { password: null, ordine: null });

function inviaListaStanze(target = io) {
  const elenco = Array.from(stanzeAttive.entries()).map(([nome, info]) => ({
    nome,
    protetta: Boolean(info.password)
  }));
  target.emit("lista_stanze", elenco);
}

function aggiornaUtentiStanza(stanza) {
  if (!stanza) return;
  const presenti = new Array();
  for (const u of utentiConnessi.values()) {
    if (u.stanza === stanza) {
      presenti.push({ id: u.id, nome: u.nome, lingua: u.lingua, avatar: u.avatar || AVATAR_DEFAULT });
    }
  }
  io.to(stanza).emit("utenti_stanza", presenti);
  if (presenti.length === 0 && stanza !== "Generale") {
    stanzeAttive.delete(stanza);
    inviaListaStanze();
  }
}

function inviaStatoAmici(socket, listaNomiAmici) {
  if (!Array.isArray(listaNomiAmici)) return;
  const onlineSet = new Map();
  for (const u of utentiConnessi.values()) {
    onlineSet.set(u.nome.toLowerCase(), { id: u.id, nome: u.nome, avatar: u.avatar, stanza: u.stanza });
  }
  const stato = listaNomiAmici.map((n) => {
    const info = onlineSet.get(n.toLowerCase());
    return info ? { nome: info.nome, online: true, id: info.id, avatar: info.avatar, stanza: info.stanza } : { nome: n, online: false };
  });
  socket.emit("stato_amici", stato);
}

io.on("connection", (socket) => {
  let ultimoInvio = 0;
  inviaListaStanze(socket);

  socket.on("registra_e_entra", ({ nome, userPass, browserId, lingua, avatar, cambiaAvatar, stanza, password, creaNuova }) => {
    const nomeOk = (nome || "").trim().slice(0, 15);
    if (!nomeOk) { socket.emit("errore_stanza", "Inserisci un nickname valido."); return; }

    const chiaveUtente = nomeOk.toLowerCase();
    const uPassOk = (userPass || "").trim();
    const browserOk = (browserId || "").trim().slice(0, 64);
    let avatarFinale = (avatar || AVATAR_DEFAULT).slice(0, 8);

    if (utentiRegistrati.has(chiaveUtente)) {
      const salvato = utentiRegistrati.get(chiaveUtente);
      if (salvato.browserId && browserOk && salvato.browserId !== browserOk) {
        socket.emit("errore_stanza", "Questo nickname è registrato su un altro browser.");
        return;
      }
      if (salvato.pass && salvato.pass !== uPassOk) {
        socket.emit("errore_stanza", "Password personale errata per questo nickname.");
        return;
      }
      let aggiornato = false;
      if (!salvato.browserId && browserOk) { salvato.browserId = browserOk; aggiornato = true; }
      if (salvato.avatar && !cambiaAvatar) {
        avatarFinale = salvato.avatar;
      } else if (cambiaAvatar && avatarFinale !== salvato.avatar) {
        salvato.avatar = avatarFinale;
        aggiornato = true;
      }
      if (aggiornato) salvaUtentiDB();
    } else {
      utentiRegistrati.set(chiaveUtente, { nome: nomeOk, pass: uPassOk, browserId: browserOk, avatar: avatarFinale });
      salvaUtentiDB();
    }

    const linguaOk = lingua || "it";
    const stanzaOk = (stanza || "Generale").trim().slice(0, 25) || "Generale";
    const passStanzaOk = (password || "").trim();

    if (creaNuova) {
      if (stanzeAttive.has(stanzaOk)) { socket.emit("errore_stanza", "Esiste già una stanza con questo nome."); return; }
      stanzeAttive.set(stanzaOk, { password: passStanzaOk || null, ordine: null });
      inviaListaStanze();
    } else {
      const info = stanzeAttive.get(stanzaOk);
      if (!info) { socket.emit("errore_stanza", "La stanza selezionata non esiste più."); return; }
      if (info.password && info.password !== passStanzaOk) { socket.emit("errore_stanza", "Password errata per questa stanza."); return; }
    }

    for (const [oldId, u] of utentiConnessi.entries()) {
      if (oldId !== socket.id && u.nome.toLowerCase() === chiaveUtente) {
        const oldSocket = io.sockets.sockets.get(oldId);
        if (oldSocket) { oldSocket.emit("errore_chat", "Connessione chiusa: hai aperto la chat altrove."); oldSocket.disconnect(true); }
        utentiConnessi.delete(oldId);
      }
    }

    const vecchia = utentiConnessi.get(socket.id)?.stanza;
    socket.rooms.forEach((r) => { if (r !== socket.id) socket.leave(r); });
    utentiConnessi.set(socket.id, { id: socket.id, nome: nomeOk, lingua: linguaOk, avatar: avatarFinale, stanza: stanzaOk });
    socket.join(stanzaOk);

    socket.emit("ingresso_confermato", { nome: nomeOk, userPass: uPassOk, lingua: linguaOk, avatar: avatarFinale, stanza: stanzaOk });
    const infoStanza = stanzeAttive.get(stanzaOk);
    socket.emit("aggiorna_ordine", infoStanza ? infoStanza.ordine : null);

    if (vecchia && vecchia !== stanzaOk) {
      aggiornaUtentiStanza(vecchia);
      socket.to(vecchia).emit("avviso_stanza", `${avatarFinale} ${nomeOk} ha lasciato la stanza.`);
    }
    aggiornaUtentiStanza(stanzaOk);
    socket.to(stanzaOk).emit("avviso_stanza", `${avatarFinale} ${nomeOk} (${linguaOk.toUpperCase()}) è entrato nella stanza.`);
  });

  socket.on("controlla_amici", (listaNomi) => inviaStatoAmici(socket, listaNomi));

  socket.on("cambia_lingua", (nuovaLingua) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    u.lingua = nuovaLingua;
    aggiornaUtentiStanza(u.stanza);
    socket.to(u.stanza).emit("avviso_stanza", `${u.avatar} ${u.nome} ora parla ${nuovaLingua.toUpperCase()}.`);
  });

  socket.on("messaggio_universale", (pacchetto) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    let presenti = 0;
    for (const item of utentiConnessi.values()) { if (item.stanza === u.stanza) presenti++; }
    if (presenti < 2) { socket.emit("errore_chat", "Nessun altro nella stanza: messaggio non inviato."); return; }
    const adesso = Date.now();
    if (adesso - ultimoInvio < 1000 || !pacchetto.testoUniversale || pacchetto.testoUniversale.length > 250) return;
    ultimoInvio = adesso;
    pacchetto.mittente = `${u.avatar} ${u.nome}`;
    pacchetto.linguaOrigine = u.lingua;
    pacchetto.stanza = u.stanza;
    socket.to(u.stanza).emit("nuovo_messaggio", pacchetto);
  });

  socket.on("messaggio_privato", (pacchetto) => {
    const mittente = utentiConnessi.get(socket.id);
    const destinatario = utentiConnessi.get(pacchetto.destinatarioId);
    if (!mittente || !destinatario) { socket.emit("errore_chat", "Il giocatore destinatario non è più online."); return; }
    const adesso = Date.now();
    if (adesso - ultimoInvio < 1000 || !pacchetto.testoUniversale || pacchetto.testoUniversale.length > 250) return;
    ultimoInvio = adesso;
    pacchetto.mittenteId = mittente.id;
    pacchetto.mittente = `${mittente.avatar} ${mittente.nome}`;
    pacchetto.linguaOrigine = mittente.lingua;
    io.to(destinatario.id).emit("nuovo_sussurro", pacchetto);
  });

  socket.on("imposta_ordine", (pacchetto) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    const info = stanzeAttive.get(u.stanza);
    if (!info) return;
    if (!pacchetto || !pacchetto.testoUniversale) {
      info.ordine = null;
      io.to(u.stanza).emit("aggiorna_ordine", null);
      socket.to(u.stanza).emit("avviso_stanza", `${u.nome} ha rimosso l'ordine fissato.`);
      return;
    }
    info.ordine = { autore: u.nome, testoUniversale: pacchetto.testoUniversale.slice(0, 200), terminiProtetti: pacchetto.terminiProtetti || new Array() };
    io.to(u.stanza).emit("aggiorna_ordine", info.ordine);
    socket.to(u.stanza).emit("avviso_stanza", `${u.nome} ha aggiornato gli ordini di alleanza.`);
  });

  socket.on("disconnect", () => {
    const u = utentiConnessi.get(socket.id);
    if (u) {
      const stanza = u.stanza;
      const nome = `${u.avatar || AVATAR_DEFAULT} ${u.nome}`;
      utentiConnessi.delete(socket.id);
      aggiornaUtentiStanza(stanza);
      socket.to(stanza).emit("avviso_stanza", `${nome} è uscito dalla chat.`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Server attivo porta " + PORT));
