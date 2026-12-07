/* chat_avvio.js - Generazione file accesso client (con amici) e auto-login */
let autoAccessoEseguito = false;

function scaricaFileAccesso(nome, userPass, lingua, avatar, stanza, roomPass) {
  const n = (nome || "").trim();
  if (!n) return alert("Inserisci prima il tuo Nickname per generare il file.");
  const baseUrl = window.location.origin + window.location.pathname;
  const q = new URLSearchParams();
  q.set("nick", n);
  if (userPass) q.set("upass", userPass);
  if (lingua) q.set("lang", lingua);
  if (avatar) q.set("av", avatar);
  if (stanza) q.set("stanza", stanza);
  if (roomPass) q.set("rpass", roomPass);
  if (typeof listaAmici !== "undefined" && listaAmici.length > 0) {
    q.set("amici", listaAmici.join(","));
  }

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

function importaAmiciDaUrl(params) {
  const amiciUrl = (params.get("amici") || "").trim();
  if (!amiciUrl || typeof salvaAmiciLocali !== "function") return;
  const importati = amiciUrl.split(",").map((s) => s.trim()).filter(Boolean);
  const uniti = Array.from(new Set([...(listaAmici || new Array()), ...importati]));
  salvaAmiciLocali(uniti);
}

function tentaAutoAccesso() {
  if (autoAccessoEseguito || mioProfilo.registrato) return false;

  const params = new URLSearchParams(window.location.search);
  importaAmiciDaUrl(params);

  const nickUrl = (params.get("nick") || "").trim().slice(0, 15);
  const uPassUrl = (params.get("upass") || "").trim();
  const langUrl = (params.get("lang") || "").trim().toLowerCase();
  const avUrl = (params.get("av") || "").trim();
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
      browserId: ottieniBrowserId(),
      lingua: linguaScelta,
      avatar: avUrl || mioProfilo.avatar,
      cambiaAvatar: false,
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
      browserId: ottieniBrowserId(),
      lingua: linguaAttiva,
      avatar: salvato.avatar || AVATAR_DEFAULT,
      cambiaAvatar: false,
      stanza: stanzaTarget,
      password: "",
      creaNuova: false
    });
    return true;
  }

  return false;
}
