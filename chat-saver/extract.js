(async () => {
  if (window.__saving) return;
  window.__saving = true;
  const format = window.__format;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const toast = document.createElement('div');
  toast.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:12px 16px;background:#111;color:#fff;border-radius:8px;font:14px system-ui';
  document.body.append(toast);

  const SITES = {
    'chatgpt.com': '[data-message-author-role]',
    'claude.ai': '[data-testid="user-message"], .font-claude-response, .font-claude-message',
    'gemini.google.com': 'user-query, model-response'
  };
  const selector = SITES[location.hostname];
  const find = () => {
    const all = selector ? [...document.querySelectorAll(selector)] : [];
    return all.filter(e => !all.some(o => o !== e && o.contains(e)));
  };
  const known = find().length > 0;
  const nodes = () => known ? find() : [document.querySelector('main') || document.body];
  const roleOf = e => !known ? 'Page'
    : e.getAttribute('data-message-author-role') === 'user' || e.matches('[data-testid="user-message"], user-query') ? 'You' : 'Assistant';

  function clean(el) {
    const c = el.cloneNode(true);
    c.querySelectorAll('script,style,button,svg,nav,form,input,textarea,iframe,noscript').forEach(n => n.remove());
    c.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => {
      if (!['href', 'src', 'alt', 'colspan', 'rowspan'].includes(a.name)) n.removeAttribute(a.name);
    }));
    return c;
  }

  function md(n) {
    if (n.nodeType === 3) return n.textContent;
    if (n.nodeType !== 1) return '';
    const t = n.tagName.toLowerCase();
    if (t === 'pre') return '\n```\n' + (n.querySelector('code') || n).textContent.replace(/\n$/, '') + '\n```\n';
    const x = [...n.childNodes].map(md).join('');
    if (/^h[1-6]$/.test(t)) return '\n' + '#'.repeat(+t[1]) + ' ' + x + '\n';
    if (t === 'p' || t === 'div') return '\n' + x + '\n';
    if (t === 'br') return '\n';
    if (t === 'li') return '\n- ' + x.trim();
    if (t === 'ul' || t === 'ol') return x + '\n';
    if (t === 'strong' || t === 'b') return '**' + x + '**';
    if (t === 'em' || t === 'i') return '*' + x + '*';
    if (t === 'code') return '`' + x + '`';
    if (t === 'a') return '[' + x + '](' + (n.getAttribute('href') || '') + ')';
    if (t === 'img') return '![' + (n.alt || 'image') + '](' + (n.getAttribute('src') || '') + ')';
    if (t === 'table') return '\n' + [...n.querySelectorAll('tr')].map((r, i) => {
      const cells = [...r.children].map(c => c.textContent.trim().replace(/\|/g, '\\|'));
      return '| ' + cells.join(' | ') + ' |' + (i ? '' : '\n|' + ' --- |'.repeat(cells.length));
    }).join('\n') + '\n';
    return x;
  }

  const list = [];
  const seen = new WeakMap();
  function collect() {
    let at = -1;
    const used = new Set();
    for (const el of nodes()) {
      const c = clean(el);
      const role = roleOf(el);
      const id = el.getAttribute('data-message-id');
      const key = id || role + c.textContent;
      let item = seen.get(el);
      if (!item || (id && item.key !== id)) item = list.find((m, i) => m.key === key && (id || i > at) && !used.has(m));
      if (!item) { item = {}; list.splice(at + 1, 0, item); }
      Object.assign(item, { key, role, html: c.innerHTML, text: md(c).replace(/\n{3,}/g, '\n\n').trim() });
      seen.set(el, item);
      used.add(item);
      at = list.indexOf(item);
    }
  }

  function scroller() {
    let e = nodes()[0];
    while (e && e !== document.body) {
      if (e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
      e = e.parentElement;
    }
    return document.scrollingElement;
  }

  try {
    const box = scroller();
    const start = box.scrollTop;
    toast.textContent = 'Loading older messages…';
    for (let stable = 0, last = 0, i = 0; stable < 3 && i < 200; i++) {
      box.scrollTop = 0;
      await sleep(700);
      stable = box.scrollHeight === last ? stable + 1 : 0;
      last = box.scrollHeight;
    }
    for (let i = 0; i < 2000; i++) {
      collect();
      toast.textContent = 'Collected ' + list.length + ' messages…';
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 5) break;
      box.scrollTop += box.clientHeight * 0.6;
      await sleep(400);
    }
    collect();
    box.scrollTop = start;

    const chat = {
      title: document.title || 'Chat',
      url: location.href,
      saved: new Date().toISOString(),
      messages: list.map(({ role, text, html }) => ({ role, text, html }))
    };
    if (format === 'pdf') {
      await chrome.runtime.sendMessage({ type: 'print', chat });
    } else {
      const plain = chat.messages.map(({ role, text }) => ({ role, text }));
      const body = format === 'json'
        ? JSON.stringify({ ...chat, messages: plain }, null, 2)
        : '# ' + chat.title + '\n\n' + chat.url + '\n\n' + plain.map(m => '## ' + m.role + '\n\n' + m.text).join('\n\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' }));
      a.download = (chat.title.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'chat') + '.' + format;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    toast.textContent = known
      ? 'Done: ' + list.length + ' messages. Check the count and the last reply.'
      : 'Saved visible page text. This site is not fully supported.';
  } catch (e) {
    toast.textContent = 'Save failed: ' + e.message;
  }
  window.__saving = false;
  setTimeout(() => toast.remove(), 8000);
})();
