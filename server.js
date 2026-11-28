const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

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
      presenti.push({ id: u.id, nome: u.nome, lingua: u.lingua });
    }
  }
  io.to(stanza).emit("utenti_stanza", presenti);

  if (presenti.length === 0 && stanza !== "Generale") {
    stanzeAttive.delete(stanza);
    inviaListaStanze();
  }
}

io.on("connection", (socket) => {
  let ultimoInvio = 0;
  inviaListaStanze(socket);

  socket.on("registra_e_entra", ({ nome, lingua, stanza, password, creaNuova }) => {
    const nomeOk = (nome || "Anonimo").trim().slice(0, 15) || "Anonimo";
    const linguaOk = lingua || "it";
    const stanzaOk = (stanza || "Generale").trim().slice(0, 25) || "Generale";
    const passOk = (password || "").trim();

    if (creaNuova) {
      if (stanzeAttive.has(stanzaOk)) {
        socket.emit("errore_stanza", "Esiste gi\u00E0 una stanza con questo nome.");
        return;
      }
      stanzeAttive.set(stanzaOk, { password: passOk || null, ordine: null });
      inviaListaStanze();
    } else {
      const info = stanzeAttive.get(stanzaOk);
      if (!info) {
        socket.emit("errore_stanza", "La stanza selezionata non esiste pi\u00F9.");
        return;
      }
      if (info.password && info.password !== passOk) {
        socket.emit("errore_stanza", "Password errata per questa stanza.");
        return;
      }
    }

    const vecchia = utentiConnessi.get(socket.id)?.stanza;
    socket.rooms.forEach((r) => {
      if (r !== socket.id) socket.leave(r);
    });

    utentiConnessi.set(socket.id, {
      id: socket.id,
      nome: nomeOk,
      lingua: linguaOk,
      stanza: stanzaOk
    });

    socket.join(stanzaOk);
    socket.emit("ingresso_confermato", { nome: nomeOk, lingua: linguaOk, stanza: stanzaOk });

    const infoStanza = stanzeAttive.get(stanzaOk);
    socket.emit("aggiorna_ordine", infoStanza ? infoStanza.ordine : null);

    if (vecchia && vecchia !== stanzaOk) {
      aggiornaUtentiStanza(vecchia);
      socket.to(vecchia).emit("avviso_stanza", `${nomeOk} ha lasciato la stanza.`);
    }
    aggiornaUtentiStanza(stanzaOk);
    socket.to(stanzaOk).emit("avviso_stanza", `${nomeOk} (${linguaOk.toUpperCase()}) \u00E8 entrato nella stanza.`);
  });

  socket.on("cambia_lingua", (nuovaLingua) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;
    u.lingua = nuovaLingua;
    aggiornaUtentiStanza(u.stanza);
    socket.to(u.stanza).emit("avviso_stanza", `${u.nome} ora parla ${nuovaLingua.toUpperCase()}.`);
  });

  socket.on("messaggio_universale", (pacchetto) => {
    const u = utentiConnessi.get(socket.id);
    if (!u) return;

    let presenti = 0;
    for (const item of utentiConnessi.values()) {
      if (item.stanza === u.stanza) presenti++;
    }
    if (presenti < 2) {
      socket.emit("errore_chat", "Nessun altro nella stanza: messaggio non inviato.");
      return;
    }

    const adesso = Date.now();
    if (adesso - ultimoInvio < 1000) return;
    if (!pacchetto.testoUniversale || pacchetto.testoUniversale.length > 250) return;

    ultimoInvio = adesso;
    pacchetto.mittente = u.nome;
    pacchetto.linguaOrigine = u.lingua;
    pacchetto.stanza = u.stanza;

    socket.to(u.stanza).emit("nuovo_messaggio", pacchetto);
  });

  socket.on("messaggio_privato", (pacchetto) => {
    const mittente = utentiConnessi.get(socket.id);
    const destinatario = utentiConnessi.get(pacchetto.destinatarioId);
    if (!mittente || !destinatario) {
      socket.emit("errore_chat", "Il giocatore destinatario non \u00E8 pi\u00F9 online.");
      return;
    }

    const adesso = Date.now();
    if (adesso - ultimoInvio < 1000) return;
    if (!pacchetto.testoUniversale || pacchetto.testoUniversale.length > 250) return;

    ultimoInvio = adesso;
    pacchetto.mittenteId = mittente.id;
    pacchetto.mittente = mittente.nome;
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

    info.ordine = {
      autore: u.nome,
      testoUniversale: pacchetto.testoUniversale.slice(0, 200),
      terminiProtetti: pacchetto.terminiProtetti || new Array()
    };
    io.to(u.stanza).emit("aggiorna_ordine", info.ordine);
    socket.to(u.stanza).emit("avviso_stanza", `${u.nome} ha aggiornato gli ordini di alleanza.`);
  });

  socket.on("disconnect", () => {
    const u = utentiConnessi.get(socket.id);
    if (u) {
      const stanza = u.stanza;
      const nome = u.nome;
      utentiConnessi.delete(socket.id);
      aggiornaUtentiStanza(stanza);
      socket.to(stanza).emit("avviso_stanza", `${nome} \u00E8 uscito dalla chat.`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Server attivo porta " + PORT));
