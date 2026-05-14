/* ============================================
   loader.js — loading screen animation (~2s total)
   ============================================ */

(function(){
  const loader = document.getElementById('loader');
  const fill = document.getElementById('loaderBarFill');
  const pct = document.getElementById('loaderPct');
  if(!loader || !fill || !pct) return;

  let progress = 0;
  const target = 100;
  const totalMs = 1200;
  const stepMs = 50;
  const increment = (target / totalMs) * stepMs;

  const tick = () => {
    progress += increment + (Math.random() * 1.0 - 0.3);
    if(progress >= target){
      progress = target;
      fill.style.width = '100%';
      pct.textContent = '100%';
      setTimeout(() => {
        loader.classList.add('hidden');
        setTimeout(() => loader.remove(), 400);
      }, 200);
      return;
    }
    fill.style.width = progress + '%';
    pct.textContent = String(Math.floor(progress)).padStart(2,'0') + '%';
    setTimeout(tick, stepMs);
  };

  setTimeout(tick, 350);
})();
