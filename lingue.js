/* lingue.js - Archivio internazionale automatico (Intl.DisplayNames) */

const CODICI_ISO_MONDIALI = new Array(
  "af","sq","am","ar","hy","az","eu","be","bn","bs","bg","ca","ceb","ny","zh",
  "co","hr","cs","da","nl","en","eo","et","tl","fi","fr","fy","gl","ka","de",
  "el","gu","ht","ha","haw","he","hi","hmn","hu","is","ig","id","ga","it","ja",
  "jv","kn","kk","km","rw","ko","ku","ky","lo","la","lv","lt","lb","mk","mg",
  "ms","ml","mt","mi","mr","mn","my","ne","no","or","ps","fa","pl","pt","pa",
  "ro","ru","sm","gd","sr","st","sn","sd","si","sk","sl","so","es","su","sw",
  "sv","tg","ta","tt","te","th","tr","tk","uk","ur","ug","uz","vi","cy","xh",
  "yi","yo","zu"
);

function nomeNativoLingua(code) {
  try {
    if (typeof Intl !== "undefined" && Intl.DisplayNames) {
      const dn = new Intl.DisplayNames(new Array(code), { type: "language" });
      const nome = dn.of(code);
      if (nome && nome.toLowerCase() !== code.toLowerCase()) {
        return nome.charAt(0).toUpperCase() + nome.slice(1);
      }
    }
  } catch (e) {}
  return code.toUpperCase();
}

function ottieniElencoLingue() {
  const lista = CODICI_ISO_MONDIALI.map((code) => ({
    code,
    nome: nomeNativoLingua(code)
  }));
  return lista.sort((a, b) => a.nome.localeCompare(b.nome));
}

function generaOpzioniLingueHTML() {
  return ottieniElencoLingue()
    .map((l) => `<option value="${l.code}">${l.nome} (${l.code.toUpperCase()})</option>`)
    .join("");
}

function popolaSelectLingue(linguaAttuale) {
  const html = generaOpzioniLingueHTML();
  const listaId = new Array("miaLingua", "reg-lingua");
  listaId.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = html;
      if (linguaAttuale) el.value = linguaAttuale;
    }
  });
}

function aggiornaEtichettaIoParlo() {
  const sel = document.getElementById("miaLingua");
  if (!sel) return;
  const label = document.querySelector('label[for="miaLingua"]');
  if (label && typeof applicaLinguaInterfaccia === "function") {
    label.setAttribute("data-ui", "");
  }
}
