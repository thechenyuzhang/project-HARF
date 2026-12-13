// Use the same UTC day boundary as the original Universe page.
const release = Date.UTC(2022, 10, 30);
const days = document.querySelector('[data-days]');
const seconds = document.querySelector('[data-seconds]');
const number = new Intl.NumberFormat('en-US');

function renderClock() {
  const elapsed = Math.floor((Date.now() - release) / 1000);
  const day = number.format(Math.floor(elapsed / 86400));
  if (days.textContent !== day) days.textContent = day;
  seconds.textContent = number.format(elapsed);
}

renderClock();
setInterval(renderClock, 1000);
