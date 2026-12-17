chrome.storage.local.get('print').then(async ({ print: chat }) => {
  if (!chat) return;
  document.title = chat.title;
  const main = document.querySelector('main');
  const h = document.createElement('h1');
  h.textContent = chat.title;
  main.append(h);
  for (const m of chat.messages) {
    const s = document.createElement('section');
    const r = document.createElement('h2');
    r.textContent = m.role;
    const body = new DOMParser().parseFromString(m.html, 'text/html').body;
    s.append(r, ...body.childNodes);
    main.append(s);
  }
  await chrome.storage.local.remove('print');
  setTimeout(() => window.print(), 800);
});
