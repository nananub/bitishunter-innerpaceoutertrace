/* ============================================
   main.js — page navigation and initialization
   ============================================ */

function showPage(name){
  const home = document.getElementById('home');
  const board = document.getElementById('boardPage');
  const about = document.getElementById('aboutPage');

  home.style.display = name === 'home' ? 'block' : 'none';
  board.classList.toggle('active', name === 'board');
  about.classList.toggle('active', name === 'about');

  document.body.classList.toggle('page-home', name === 'home');
  document.body.classList.toggle('page-board', name === 'board');
  document.body.classList.toggle('page-about', name === 'about');
}

function goHome(){
  showPage('home');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function goBoard(){
  showPage('board');
  window.scrollTo({ top: 0 });
  await refreshBoard();
}

function goAbout(){
  showPage('about');
  window.scrollTo({ top: 0 });
  if(typeof initAboutPage === 'function') initAboutPage();
}

function navTo(anchorId){
  const onHome = document.getElementById('home').style.display !== 'none';
  if(!onHome){
    showPage('home');
    setTimeout(() => {
      const el = document.getElementById(anchorId);
      if(el) el.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  } else {
    const el = document.getElementById(anchorId);
    if(el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

/* ----- Hamburger menu ----- */
function toggleMenu(){
  const links = document.getElementById('navLinks');
  const ham = document.getElementById('hamburger');
  const isOpen = links.classList.toggle('open');
  ham.classList.toggle('open', isOpen);
  document.body.style.overflow = isOpen ? 'hidden' : '';
  syncMobileAuth();
}
function closeMenu(){
  const links = document.getElementById('navLinks');
  const ham = document.getElementById('hamburger');
  links.classList.remove('open');
  ham.classList.remove('open');
  document.body.style.overflow = '';
}

/* mirror the desktop nav-auth chip/button into the mobile menu */
function syncMobileAuth(){
  const slot = document.getElementById('mobileAuthSlot');
  const navAuth = document.getElementById('navAuth');
  if(!slot || !navAuth) return;
  slot.innerHTML = navAuth.innerHTML;
  /* any action button in the mobile slot should close the menu first */
  slot.querySelectorAll('button').forEach(btn => {
    const original = btn.getAttribute('onclick') || '';
    btn.setAttribute('onclick', 'closeMenu();' + original);
  });
}

(async function init(){
  document.body.classList.add('page-home');
  buildAvatarPicker();
  await loadUser();
  renderNavAuth();
  syncMobileAuth();
  await loadPosts();

  setInterval(async () => {
    if(document.getElementById('boardPage').classList.contains('active')){
      await loadPosts();
      renderWall();
      updateStats();
    }
  }, 12000);
})();