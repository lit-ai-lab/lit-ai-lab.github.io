const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#primary');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('expanded', open);
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('expanded')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('expanded')) {
    setMenu(false);
    menu.focus();
  }
});
document.addEventListener('click', event => {
  if (!event.target.closest('.mast')) setMenu(false);
});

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
      panel.hidden = !active;
      if (active) bibliography.querySelector('.empty').hidden = matches > 0;
    });
    document.querySelectorAll('.langs a').forEach(link => { link.hash = selected.getAttribute('aria-controls'); });
  }
  filters.forEach(button => button.addEventListener('click', () => {
    history.replaceState(null, '', '#' + button.getAttribute('aria-controls'));
    showPapers();
  }));
  window.addEventListener('hashchange', showPapers);
  search.addEventListener('input', showPapers);
  showPapers();
}

document.querySelectorAll('.photo').forEach(frame => {
  const controls = frame.querySelector('.gallery-controls');
  const picker = frame.querySelector('input');
  const clear = frame.querySelector('.clear-photo');
  const originals = [...frame.querySelectorAll('img')];
  let previews = [];
  let index = 0;
  function show(delta = 0) {
    const images = previews.length ? previews : originals;
    index = images.length ? (index + delta + images.length) % images.length : 0;
    originals.concat(previews).forEach(image => { image.hidden = image !== images[index]; });
    frame.querySelector('.fallback').hidden = images.length > 0;
    if (clear) clear.hidden = previews.length === 0;
    if (controls) {
      controls.hidden = images.length < 2;
      controls.querySelector('output').textContent = (index + 1) + ' / ' + images.length;
    }
  }
  frame.querySelectorAll('[data-delta]').forEach(button =>
    button.addEventListener('click', () => show(Number(button.dataset.delta))));
  show();
  if (!picker) return;
  // Local Hugo preview only. Images never leave the browser.
  const key = 'lit-preview:' + frame.dataset.slot;
  function preview(files) {
    previews.forEach(img => { URL.revokeObjectURL(img.src); img.remove(); });
    previews = files.map(file => {
      const img = new Image();
      img.alt = frame.getAttribute('aria-label');
      img.src = URL.createObjectURL(file);
      frame.append(img);
      return img;
    });
    index = 0;
    show();
  }
  let db;
  if (window.indexedDB) {
    const req = indexedDB.open('lit-local-preview', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('images');
    req.onsuccess = () => {
      db = req.result;
      const read = db.transaction('images').objectStore('images').get(key);
      read.onsuccess = () => { if (read.result && !previews.length) preview(read.result); };
    };
  }
  function save(files) {
    preview(files);
    picker.value = '';
    if (!db) return;
    const images = db.transaction('images','readwrite').objectStore('images');
    if (files.length) images.put(files,key);
    else images.delete(key);
  }
  picker.addEventListener('change', () => {
    const images = [...picker.files].filter(f => ['image/jpeg','image/webp','image/png'].includes(f.type));
    if (images.length) save(images);
  });
  clear.addEventListener('click', () => save([]));
});
