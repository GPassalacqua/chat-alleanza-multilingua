/* chat_amici.js - Lista amici memorizzata nel client e stato online */
let listaAmici = new Array();
let statoAmiciOnline = new Array();

function caricaAmiciLocali() {
  try {
    const raw = localStorage.getItem("chatAlleanzaAmici");
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) listaAmici = arr;
    }
  } catch (e) {}
  return listaAmici;
}

function salvaAmiciLocali(nuovaLista) {
  if (Array.isArray(nuovaLista)) {
    listaAmici = Array.from(new Set(nuovaLista.map((n) => n.trim()).filter(Boolean)));
  }
  try { localStorage.setItem("chatAlleanzaAmici", JSON.stringify(listaAmici)); } catch (e) {}
  aggiornaBarraAmiciUI();
  richiediStatoAmici();
}

function aggiungiAmico(nome) {
  const n = (nome || "").trim().slice(0, 15);
  if (!n || n.toLowerCase() === (mioProfilo.nome || "").toLowerCase()) return;
  if (!listaAmici.some((a) => a.toLowerCase() === n.toLowerCase())) {
    listaAmici.push(n);
    salvaAmiciLocali(listaAmici);
  }
}

function rimuoviAmico(nome) {
  listaAmici = listaAmici.filter((a) => a.toLowerCase() !== nome.toLowerCase());
  salvaAmiciLocali(listaAmici);
}

function richiediStatoAmici() {
  if (typeof socket !== "undefined" && listaAmici.length > 0) {
    socket.emit("controlla_amici", listaAmici);
  } else {
    statoAmiciOnline = new Array();
    aggiornaBarraAmiciUI();
  }
}

function aggiornaBarraAmiciUI() {
  const box = document.getElementById("box-lista-amici");
  if (!box) return;
  if (listaAmici.length === 0) {
    box.innerHTML = `<span style="font-size:0.85em; color:#666;">Nessun amico salvato. Clicca su + accanto a un utente per aggiungerlo.</span>`;
    return;
  }
  const pallinoVerde = String.fromCodePoint(0x1F7E2);
  const pallinoGrigio = String.fromCodePoint(0x26AA);
  const righe = listaAmici.map((nome) => {
    const info = statoAmiciOnline.find((s) => s.nome.toLowerCase() === nome.toLowerCase());
    const online = info && info.online;
    const stato = online ? `${pallinoVerde} (${info.stanza})` : pallinoGrigio;
    const click = online && typeof impostaSussurro === "function"
      ? `onclick="impostaSussurro('${info.id}', '${info.nome.replace(/'/g, "\\'")}')" style="cursor:pointer; text-decoration:underline; color:#0284c7;"`
      : `style="color:#666;"`;
    return `<span style="display:inline-flex; align-items:center; gap:4px; background:rgba(0,0,0,0.05); padding:3px 7px; border-radius:12px; margin:2px; font-size:0.85em;">
      <span ${click}>${stato} ${nome}</span>
      <button type="button" onclick="rimuoviAmico('${nome.replace(/'/g, "\\'")}')" style="width:auto; padding:0 4px; background:transparent; color:#dc3545; border:none; font-weight:bold; cursor:pointer;">x</button>
    </span>`;
  });
  box.innerHTML = righe.join("");
}

caricaAmiciLocali();
setInterval(richiediStatoAmici, 15000);
