// Makes the app installable and usable offline.

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

(function () {
  const btn = document.getElementById('installBtn');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) return;

  let promptEvent = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; });

  // iPhone and iPad have no install prompt, so show the steps instead.
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) btn.hidden = false;

  btn.addEventListener('click', async () => {
    if (promptEvent) {
      promptEvent.prompt();
      await promptEvent.userChoice;
      promptEvent = null;
      btn.hidden = true;
    } else if (ios) {
      alert('To install: tap the Share button, then "Add to Home Screen".\n\n' +
        'The installed app may start blank. Use Export here first, then Import inside the app.');
    }
  });
})();
