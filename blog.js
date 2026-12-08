// Behaviour for blog.html (moved out of the page so the Content-Security-Policy can block inline scripts).
const obs = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.05, rootMargin: '0px 0px -40px 0px' });

document.querySelectorAll('.post').forEach(el => obs.observe(el));
