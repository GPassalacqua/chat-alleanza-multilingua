/* Server.js - Parte 1 */
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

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

let lingueExtraServer = new Array();
const GIST_ID = process.env.GIST_ID || "";
const GH_TOKEN = process.env.GH_TOKEN || "";
const punto = String.fromCharCode(46);
const API_GIST = "https://api" + punto + "github" + punto + "com/gists/" + GIST_ID;

async function caricaLingueDB() {
  if (!GIST_ID) return;
  try {
    const r = await fetch(API_GIST, { headers: { "User-Agent": "ChatAlleanza" } });
    const dati = await r.json();
    const testo = dati.files && dati.files["lingue.json"] ? dati.files["lingue.json"].content.trim() : "";
    if (!testo) return;
    const lista = JSON.parse(testo);
    if (Array.isArray(lista)) lingueExtraServer = lista;
  } catch (e) { console.log("Errore caricamento lingue:", e.message); }
}

async function salvaLingueDB() {
  if (!GIST_ID || !GH_TOKEN) return;
  try {
    const r = await fetch(API_GIST, {
      method: "PATCH",
      headers: {
        "Authorization": "Bearer " + GH_TOKEN,
        "Accept": "application/vnd.github+json",
        "User-Agent": "ChatAlleanza",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ files: { "lingue.json": { content: JSON.stringify(lingueExtraServer) } } })
    });
    if (!r.ok) console.log("Errore GitHub salvataggio:", r.status);
  } catch (e) { console.log("Errore salvataggio lingue:", e.message); }
}

caricaLingueDB();

io.on("connection", (socket) => {
  let ultimoInvio = 0;
  inviaListaStanze(socket);
  socket.emit("aggiorna_lingue_extra", lingueExtraServer);

  socket.on("nuova_lingua_globale", (dati) => {
    if (!dati || !dati.code || !dati.nome) return;
    const code = String(dati.code).trim().toLowerCase();
    const nome = String(dati.nome).trim().slice(0, 25);
    if (!/^[a-z]{2,5}$/.test(code) || !nome) return;
    const nomeNorm = nome.toLowerCase();
    if (!lingueExtraServer.some((l) => l.code === code || l.nome.toLowerCase() === nomeNorm)) {
      lingueExtraServer.push({ code, nome });
      io.emit("aggiorna_lingue_extra", lingueExtraServer);
      salvaLingueDB();
    }
  });
/* Server.js - Parte 2 */
  socket.on("registra_e_entra", ({ nome, lingua, avatar, stanza, password, creaNuova }) => {
    const nomeOk = (nome || "Anonimo").trim().slice(0, 15) || "Anonimo";
    const linguaOk = lingua || "it";
    const avatarOk = (avatar || AVATAR_DEFAULT).slice(0, 4);
    const stanzaOk = (stanza || "Generale").trim().slice(0, 25) || "Generale";
    const passOk = (password || "").trim();

    if (creaNuova) {
      if (stanzeAttive.has(stanzaOk)) {
        socket.emit("errore_stanza", "Esiste già una stanza con questo nome.");
        return;
      }
      stanzeAttive.set(stanzaOk, { password: passOk || null, ordine: null });
      inviaListaStanze();
    } else {
      const info = stanzeAttive.get(stanzaOk);
      if (!info) {
        socket.emit("errore_stanza", "La stanza selezionata non esiste più.");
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
      avatar: avatarOk,
      stanza: stanzaOk
    });

    socket.join(stanzaOk);
    socket.emit("ingresso_confermato", { nome: nomeOk, lingua: linguaOk, avatar: avatarOk, stanza: stanzaOk });

    const infoStanza = stanzeAttive.get(stanzaOk);
    socket.emit("aggiorna_ordine", infoStanza ? infoStanza.ordine : null);

    if (vecchia && vecchia !== stanzaOk) {
      aggiornaUtentiStanza(vecchia);
      socket.to(vecchia).emit("avviso_stanza", `${avatarOk} ${nomeOk} ha lasciato la stanza.`);
    }
    aggiornaUtentiStanza(stanzaOk);
    socket.to(stanzaOk).emit("avviso_stanza", `${avatarOk} ${nomeOk} (${linguaOk.toUpperCase()}) è entrato nella stanza.`);
  });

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
    pacchetto.mittente = `${u.avatar} ${u.nome}`;
    pacchetto.linguaOrigine = u.lingua;
    pacchetto.stanza = u.stanza;

    socket.to(u.stanza).emit("nuovo_messaggio", pacchetto);
  });

  socket.on("messaggio_privato", (pacchetto) => {
    const mittente = utentiConnessi.get(socket.id);
    const destinatario = utentiConnessi.get(pacchetto.destinatarioId);
    if (!mittente || !destinatario) {
      socket.emit("errore_chat", "Il giocatore destinatario non è più online.");
      return;
    }

    const adesso = Date.now();
    if (adesso - ultimoInvio < 1000) return;
    if (!pacchetto.testoUniversale || pacchetto.testoUniversale.length > 250) return;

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
      const nome = `${u.avatar || AVATAR_DEFAULT} ${u.nome}`;
      utentiConnessi.delete(socket.id);
      aggiornaUtentiStanza(stanza);
      socket.to(stanza).emit("avviso_stanza", `${nome} è uscito dalla chat.`);
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log("Server attivo porta " + PORT));
