
const codiciEmoji = [0x1F44D, 0x1F602, 0x1F525, 0x1F3AE, 0x1F198, 0x2705, 0x274C, 0x1F680, 0x1F44B, 0x1F389];

function creaBarraEmoji() {
  const barra = document.getElementById("barraEmoji");
  barra.innerHTML = "";
  codiciEmoji.forEach((codice) => {
    const btn = document.createElement("span");
    btn.innerText = String.fromCodePoint(codice);
    btn.style.cursor = "pointer";
    btn.style.fontSize = "18px";
    btn.style.marginRight = "6px";
    btn.onclick = () => {
      const input = document.getElementById("msgInput");
      input.value += String.fromCodePoint(codice);
      input.focus();
    };
    barra.appendChild(btn);
  });
}

creaBarraEmoji();



