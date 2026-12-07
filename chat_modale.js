/* chat_modale.js - Finestra modale per accesso, scelta avatar e cambio stanza */
function mostraFinestraStanza(soloCambioStanza = false, modificaProfilo = false) {
  const vecchio = document.getElementById("modale-registrazione");
  if (vecchio) vecchio.remove();

  const params = new URLSearchParams(window.location.search);
  const nickPrecomp = (params.get("nick") || mioProfilo.nome || "").trim();
  const uPassPrecomp = (params.get("upass") || mioProfilo.userPass || "").trim();
  const stanzaPrecomp = (params.get("stanza") || "").trim();

  const overlay = document.createElement("div");
  overlay.id = "modale-registrazione";
  overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.78); display:flex; align-items:center; justify-content:center; z-index:9999; padding:10px;";

  const bottoniAvatar = AVATAR_DISPONIBILI.map((a) => {
    const attivo = mioProfilo.avatar === a.label;
    return `<button type="button" class="btn-scelta-avatar" data-av="${a.label}" title="${a.nome}" style="font-size:22px; padding:6px 2px; border-radius:8px; border:2px solid ${attivo ? "#0284c7" : "#ccc"}; background:${attivo ? "#e0f2fe" : "#f8fafc"}; cursor:pointer;">${a.label}</button>`;
  }).join("");

  const bloccoNomeLingua = soloCambioStanza ? "" : `
    <label style="display:block; margin-bottom:4px; font-weight:bold;">Nickname Giocatore:</label>
    <input id="reg-nome" type="text" maxlength="15" value="${nickPrecomp}" placeholder="Es. LordMarco" style="width:100%; padding:8px; margin-bottom:8px; box-sizing:border-box;">
    <label style="display:block; margin-bottom:4px; font-weight:bold;">Password Personale (opzionale):</label>
    <input id="reg-user-pass" type="password" maxlength="25" value="${uPassPrecomp}" placeholder="Protegge il nick" style="width:100%; padding:8px; margin-bottom:10px; box-sizing:border-box;">
    <label style="display:block; margin-bottom:4px; font-weight:bold;">Scegli il tuo Avatar (fisso sul nick):</label>
    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; margin-bottom:10px;">${bottoniAvatar}</div>
    <label style="display:block; margin-bottom:4px; font-weight:bold;">Lingua Principale:</label>
    <select id="reg-lingua" style="width:100%; padding:8px; margin-bottom:12px;">${generaOpzioniLingueHTML()}</select>
  `;

  const titoloModale = modificaProfilo ? "Il tuo Profilo" : (soloCambioStanza ? "Cambia o Crea Stanza" : "Benvenuto in Chat Alleanza");
  const btnScaricaHTML = soloCambioStanza ? "" : `<button id="btn-scarica-accesso" type="button" style="width:100%; padding:10px; margin-bottom:10px; background:#16a34a; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">${ICONA_SCARICA} Scarica File Accesso (.html)</button>`;

  overlay.innerHTML = `
    <div style="background:#fff; color:#111; padding:16px; border-radius:12px; max-width:380px; width:100%; max-height:92vh; overflow-y:auto; box-shadow:0 10px 25px rgba(0,0,0,0.3);">
      <h3 style="margin-top:0; text-align:center;">${titoloModale}</h3>
      ${bloccoNomeLingua}
      <div style="margin-bottom:8px;">
        <label><input type="radio" name="modo-stanza" value="esistente" checked> Entra in stanza</label>
        <label style="margin-left:12px;"><input type="radio" name="modo-stanza" value="nuova"> Crea nuova</label>
      </div>
      <div id="box-esistente"><select id="reg-stanza" style="width:100%; padding:8px; margin-bottom:8px;"></select></div>
      <div id="box-nuova" style="display:none;"><input id="reg-nuova-nome" type="text" maxlength="25" value="${stanzaPrecomp}" placeholder="Nome Alleanza / Stanza" style="width:100%; padding:8px; margin-bottom:8px; box-sizing:border-box;"></div>
      <input id="reg-pass" type="password" maxlength="20" placeholder="Password stanza (opzionale)" style="width:100%; padding:8px; margin-bottom:12px; box-sizing:border-box;">
      ${btnScaricaHTML}
      <div style="display:flex; gap:8px;">
        ${(soloCambioStanza || modificaProfilo) ? '<button id="btn-annulla-modale" type="button" style="flex:1; padding:10px; background:#64748b; color:#fff; border:none; border-radius:6px; cursor:pointer;">Annulla</button>' : ""}
        <button id="btn-entra-chat" type="button" style="flex:2; padding:10px; background:#0284c7; color:#fff; border:none; border-radius:6px; cursor:pointer; font-weight:bold;">Entra nella Chat</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);
  aggiornaTendineStanze();

  let avatarSelezionato = mioProfilo.avatar || AVATAR_DEFAULT;
  let avatarCambiato = false;
  overlay.querySelectorAll(".btn-scelta-avatar").forEach((btn) => {
    btn.addEventListener("click", () => {
      avatarSelezionato = btn.dataset.av;
      avatarCambiato = true;
      overlay.querySelectorAll(".btn-scelta-avatar").forEach((b) => { b.style.borderColor = "#ccc"; b.style.background = "#f8fafc"; });
      btn.style.borderColor = "#0284c7";
      btn.style.background = "#e0f2fe";
    });
  });

  const regL = document.getElementById("reg-lingua");
  if (regL) regL.value = localStorage.getItem("miaLinguaScelta") || mioProfilo.lingua;

  overlay.querySelectorAll('input[name="modo-stanza"]').forEach((radio) => {
    radio.addEventListener("change", (e) => {
      const isNuova = e.target.value === "nuova";
      document.getElementById("box-esistente").style.display = isNuova ? "none" : "block";
      document.getElementById("box-nuova").style.display = isNuova ? "block" : "none";
    });
  });

  const btnScarica = document.getElementById("btn-scarica-accesso");
  if (btnScarica) {
    btnScarica.addEventListener("click", () => {
      const n = document.getElementById("reg-nome").value.trim();
      const up = document.getElementById("reg-user-pass").value.trim();
      const lg = document.getElementById("reg-lingua").value;
      const isNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
      const st = isNuova ? document.getElementById("reg-nuova-nome").value.trim() : document.getElementById("reg-stanza").value;
      const rp = document.getElementById("reg-pass").value.trim();
      scaricaFileAccesso(n, up, lg, avatarSelezionato, st || "Generale", rp);
    });
  }

  const btnAnnulla = document.getElementById("btn-annulla-modale");
  if (btnAnnulla) {
    btnAnnulla.addEventListener("click", () => {
      if (selectStanza) selectStanza.value = mioProfilo.stanza;
      overlay.remove();
    });
  }

  document.getElementById("btn-entra-chat").addEventListener("click", () => {
    const nome = soloCambioStanza ? mioProfilo.nome : document.getElementById("reg-nome").value.trim();
    const userPass = soloCambioStanza ? mioProfilo.userPass : document.getElementById("reg-user-pass").value.trim();
    const lingua = soloCambioStanza ? mioProfilo.lingua : document.getElementById("reg-lingua").value;
    if (!nome) return alert("Inserisci il tuo nickname.");

    const creaNuova = overlay.querySelector('input[name="modo-stanza"]:checked').value === "nuova";
    const stanza = creaNuova ? document.getElementById("reg-nuova-nome").value.trim() : document.getElementById("reg-stanza").value;
    const password = document.getElementById("reg-pass").value.trim();
    if (!stanza) return alert("Inserisci o seleziona una stanza.");

    if (!soloCambioStanza && typeof applicaLinguaInterfaccia === "function") applicaLinguaInterfaccia(lingua, false);
    socket.emit("registra_e_entra", {
      nome, userPass, browserId: ottieniBrowserId(), lingua,
      avatar: avatarSelezionato, cambiaAvatar: avatarCambiato, stanza, password, creaNuova
    });
  });
}
