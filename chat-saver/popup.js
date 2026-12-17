document.querySelectorAll('button').forEach(b => b.onclick = async () => {
  const s = document.getElementById('s');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const target = { tabId: tab.id };
    await chrome.scripting.executeScript({ target, func: f => { window.__format = f; }, args: [b.dataset.f] });
    await chrome.scripting.executeScript({ target, files: ['extract.js'] });
    s.textContent = 'Collecting messages. Watch the page.';
  } catch (e) {
    s.textContent = 'Cannot read this page. Open a chat and try again.';
  }
});
