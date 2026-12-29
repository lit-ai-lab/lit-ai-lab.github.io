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
      img.className = originals[0]?.className || frame.dataset.imageClass;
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
