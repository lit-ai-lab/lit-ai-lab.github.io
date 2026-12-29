const bibliography = document.querySelector('.bibliography');
if (bibliography) {
  const filters = [...bibliography.querySelectorAll('.filters button')];
  const search = bibliography.querySelector('input');
  const all = bibliography.querySelectorAll('.paper');
  const counts = new Map([...all].map(article => [article,
    (article.innerText + ' ' + article.closest('.year').querySelector('h2').textContent).toLowerCase()
  ]));
  function showPapers() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    const selected = filters.find(b => '#' + b.getAttribute('aria-controls') === location.hash) || filters[0];
    filters.forEach(button => {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const active = selected === button;
      let matches = 0;
      panel.querySelectorAll('.year').forEach(year => {
        const before = matches;
        year.querySelectorAll('.paper').forEach(article => {
          article.hidden = !terms.every(word => counts.get(article).includes(word));
          if (!article.hidden) matches++;
        });
        year.hidden = before === matches;
      });
      button.querySelector('.count').textContent = matches;
      button.setAttribute('aria-pressed', String(active));
      button.classList.toggle('btn-primary',active);
      button.classList.toggle('btn-outline-primary',!active);
      panel.hidden = !active;
      if (active) bibliography.querySelector('.empty').hidden = matches > 0;
    });
    document.querySelectorAll('header select option').forEach(option => {
      option.value = option.value.split('#')[0] + '#' + selected.getAttribute('aria-controls');
    });
  }
  filters.forEach(button => button.addEventListener('click', () => {
    history.replaceState(null, '', '#' + button.getAttribute('aria-controls'));
    showPapers();
  }));
  window.addEventListener('hashchange', showPapers);
  search.addEventListener('input', showPapers);
  showPapers();
}
