/* ============================================
   auth.js — sign-in flow and user state
   ============================================ */

const AVATAR_COLORS = [
  '#F35A0F','#F4C0D1','#FAC775','#9FE1CB',
  '#85B7EB','#AFA9EC','#F7C1C1','#C0DD97'
];
let currentUser = null;
let pickedAvatar = AVATAR_COLORS[0];

async function loadUser(){
  try{
    const r = await window.storage.get('current_user', false);
    if(r && r.value) currentUser = JSON.parse(r.value);
  }catch(e){
    currentUser = null;
  }
}

async function saveUser(u){
  try{
    await window.storage.set('current_user', JSON.stringify(u), false);
  }catch(e){
    console.warn('save user failed', e);
  }
}

async function clearUser(){
  try{ await window.storage.delete('current_user', false); }catch(e){}
  currentUser = null;
}

function openAuth(){
  document.getElementById('authModal').hidden = false;
}
function closeAuth(){
  document.getElementById('authModal').hidden = true;
}
function switchTab(tab){
  document.querySelectorAll('.auth-tabs button').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  document.getElementById('tab-username').style.display = tab === 'username' ? 'block' : 'none';
  document.getElementById('tab-email').style.display = tab === 'email' ? 'block' : 'none';
}
function buildAvatarPicker(){
  const wrap = document.getElementById('avatarPick');
  wrap.innerHTML = '';
  AVATAR_COLORS.forEach(c => {
    const b = document.createElement('button');
    b.style.background = c;
    b.type = 'button';
    if(c === pickedAvatar) b.classList.add('active');
    b.onclick = () => {
      pickedAvatar = c;
      wrap.querySelectorAll('button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
    };
    wrap.appendChild(b);
  });
}
async function submitAuth(){
  const activeTab = document.querySelector('.auth-tabs button.active').dataset.tab;
  let name = '', id = '';
  if(activeTab === 'username'){
    name = (document.getElementById('authUsername').value || '').trim();
    if(!name){ alert('Need a username'); return; }
    id = 'u_' + name.toLowerCase().replace(/[^a-z0-9]/g, '_');
  } else {
    const email = (document.getElementById('authEmail').value || '').trim();
    name = (document.getElementById('authDisplayName').value || '').trim() || email.split('@')[0];
    if(!email || !email.includes('@')){ alert('Need a valid email'); return; }
    id = 'e_' + email.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }
  currentUser = { id, name, color: pickedAvatar, joined: Date.now() };
  await saveUser(currentUser);
  renderNavAuth();
  closeAuth();
}
async function signOut(){
  await clearUser();
  renderNavAuth();
  if(typeof renderWall === 'function') renderWall();
}
function renderNavAuth(){
  const el = document.getElementById('navAuth');
  if(currentUser){
    const initial = currentUser.name.charAt(0).toUpperCase();
    el.innerHTML = `
      <div class="user-chip">
        <span class="avatar" style="background:${currentUser.color}">${initial}</span>
        ${escapeHtml(currentUser.name)}
      </div>
      <button class="signout-btn" onclick="signOut()">Sign out</button>
    `;
  } else {
    el.innerHTML = `<button class="auth-btn" onclick="openAuth()">Sign in</button>`;
  }
  /* keep mobile menu auth in sync if it exists */
  if(typeof syncMobileAuth === 'function') syncMobileAuth();
}

function escapeHtml(s){
  return (s || '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);
}
