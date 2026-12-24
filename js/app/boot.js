/* Avvio dell'app. */
loadLocal();
applyTheme();
restoreSess();
render();
/* il benvenuto aspetta che siano arrivati eventuali dati dal cloud o dalle copie automatiche */
initCloud().then(function () {
  setTimeout(welcomeMaybe, 500);
});
notifStart();
if (!CLOUD) {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {}
  autoRestoreIfEmpty();
  refreshAuto();
}
