(() => {
  const search = document.getElementById("library-search");
  const evidence = document.getElementById("library-class");
  const cards = [...document.querySelectorAll(".cf-file-card")];
  const count = document.getElementById("library-count");
  const empty = document.getElementById("library-empty");
  if (!search || !evidence || !count || !empty || !cards.length) return;
  const filter = () => {
    const query = search.value.trim().toLocaleLowerCase();
    const selected = evidence.value;
    let visible = 0;
    for (const card of cards) {
      const matchesText = !query || (card.dataset.search || card.textContent).toLocaleLowerCase().includes(query);
      const matchesEvidence = selected === "all" || card.dataset.evidence === selected;
      const show = matchesText && matchesEvidence;
      card.hidden = !show;
      if (show) visible++;
    }
    count.textContent = visible + (visible === 1 ? " record" : " records") + " shown · " + cards.length + " indexed";
    empty.hidden = visible !== 0;
  };
  search.addEventListener("input", filter);
  evidence.addEventListener("change", filter);
  filter();
})();