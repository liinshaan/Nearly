/**
 * Start-up: must be the last script.
 */
const resizeObserver = new ResizeObserver(() => {
  if (!isDragging) schedulePaint();
});

resizeObserver.observe(byId('yearSceneView'));

resizeObserver.observe(byId('chart'));

resizeObserver.observe(byId('goalSceneView'));

let lastDay = today();

const checkNewDay = () => {
  if (today() != lastDay) {
    if (shownHabitDay == lastDay) {
      shownHabitDay = today();
      shownHabitMonth = shownHabitDay.slice(0, 7);
    }
    lastDay = today();
    schedulePaint();
  }
};

setInterval(checkNewDay, 60000);

document.addEventListener('visibilitychange', checkNewDay);

applyRoute();

boot();
