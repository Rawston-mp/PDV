function updateClock() {
  const now = new Date();
  const date = now.toLocaleDateString("pt-BR");
  const time = now.toLocaleTimeString("pt-BR", { hour12: false });

  const dateField = document.getElementById("dateField");
  const timeField = document.getElementById("timeField");

  if (dateField) dateField.textContent = date;
  if (timeField) timeField.textContent = time;
}

function bindTiles() {
  const tiles = document.querySelectorAll(".tile");
  tiles.forEach((tile) => {
    tile.addEventListener("click", () => {
      const label = tile.textContent ? tile.textContent.trim() : "Modulo";
      alert("Acao selecionada: " + label + " (prototipo visual)");
    });
  });
}

updateClock();
setInterval(updateClock, 1000);
bindTiles();
