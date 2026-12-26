/* Homepage hero background video. It autoplays after the page has loaded, except with
   reduced motion, on a small screen, on a slow or data-saving connection, or when the
   visitor paused it before. The file is only requested when it is about to play. */
const KEY = 'prov-hero-motion';
const SLOW_LOAD_MS = 4000;

const video = document.querySelector('#hero-footage');
const button = document.querySelector('#hero-motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const smallScreen = matchMedia('(max-width: 767.98px), (max-height: 500px)');

let wanted = false; // should play whenever the hero is on screen
let inView = false;

// Storage can throw when the browser blocks site data; the choice then lasts for this page only.
function turnedOff() {
  try { return localStorage.getItem(KEY) === 'off'; } catch { return false; }
}
function remember(off) {
  try {
    if (off) localStorage.setItem(KEY, 'off');
    else localStorage.removeItem(KEY);
  } catch { /* see above */ }
}

function slowConnection() {
  const connection = navigator.connection;
  if (connection) return connection.saveData || /2g|3g/.test(connection.effectiveType);
  // Safari and Firefox have no Network Information API: judge by how long this page took.
  return performance.getEntriesByType('navigation')[0]?.loadEventStart > SLOW_LOAD_MS;
}

async function play() {
  if (!video.getAttribute('src')) video.src = video.dataset.src;
  try {
    await video.play();
    return true;
  } catch (error) {
    if (error.name === 'AbortError') return true; // paused again before it started
    wanted = false; // e.g. iOS Low Power Mode blocks autoplay; the button still works
    return false;
  }
}

function sync() {
  if (!wanted || !inView || document.hidden) video.pause();
  else if (video.paused) play();
}

button.hidden = false;
button.addEventListener('click', async () => {
  wanted = video.paused;
  remember(!wanted);
  if (!wanted) video.pause();
  else if (!await play()) button.textContent = 'Retry background';
});
video.addEventListener('playing', () => {
  video.classList.add('playing');
  button.textContent = 'Pause background';
});
video.addEventListener('pause', () => {
  video.classList.remove('playing');
  button.textContent = 'Play background';
});

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  sync();
}).observe(document.querySelector('.homepage-hero'));
document.addEventListener('visibilitychange', sync);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) wanted = false;
  sync();
});

function autoplay() {
  if (wanted || turnedOff() || reducedMotion.matches || smallScreen.matches || slowConnection()) return;
  wanted = true;
  sync();
}
if (document.readyState === 'complete') autoplay();
else addEventListener('load', autoplay, { once: true });
