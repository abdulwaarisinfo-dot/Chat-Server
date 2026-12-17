chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type !== 'print') return;
  chrome.storage.local.set({ print: msg.chat })
    .then(() => chrome.tabs.create({ url: 'print.html' }))
    .then(() => reply(true));
  return true;
});
