const video = document.querySelector('#hero-footage');
const button = document.querySelector('#hero-motion');

button.hidden = false;
button.addEventListener('click', async () => {
  if (!video.paused) {
    video.pause();
    return;
  }
  if (!video.getAttribute('src')) video.src = video.dataset.src;
  try {
    await video.play();
  } catch {
    button.textContent = 'Retry background';
  }
});
video.addEventListener('playing', () => {
  video.classList.add('playing');
  button.textContent = 'Pause background';
});
video.addEventListener('pause', () => {
  video.classList.remove('playing');
  button.textContent = 'Play background';
});

const hero = document.querySelector('.homepage-hero');
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) video.pause();
}).observe(hero);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) video.pause();
});
