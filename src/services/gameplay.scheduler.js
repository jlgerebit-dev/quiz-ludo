const gameplayService = require('./gameplay.service');

let timer = null;
let running = false;

function tick() {
  if (running) return;
  running = true;
  gameplayService.processTimers()
    .catch((error) => console.error(`Gameplay timer failed: ${error.message}`))
    .finally(() => {
      running = false;
    });
}

function start() {
  if (timer) return;
  timer = setInterval(tick, 1000);
  timer.unref();
}

function stop() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

module.exports = { start, stop };
