/**
 * Installation as an app and offline copy.
 */
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  byId('installApp').hidden = false;
  byId('installApp').onclick = () => {
    event.prompt();
    byId('installApp').hidden = true;
  };
});

if (location.protocol == 'https:' && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('sw.js').catch(console.error);
