/* ============================================
   board.js — story wall, posts, composer
   ============================================ */

let allPosts = [];       /* merged user posts + seeds, used for rendering */
let userPosts = [];      /* only posts created by real users — persisted */
let seedPosts = [];      /* placeholder posts — generated fresh every load, never stored */
let currentFilter = 'all';
let pendingImage = null;

/* v2 storage key — bumped so any previously-cached seed posts get dropped on first load.
   User-created posts are not affected because they have different ids. */
const LS_KEY = 'bitis_user_posts_v2';
const OLD_LS_KEYS = ['bitis_posts_v1']; /* old keys to migrate from once, then clean up */

function lsLoad(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(raw) return JSON.parse(raw);
  }catch(e){}
  /* one-time migration: pull non-seed posts out of any old keys */
  let migrated = [];
  OLD_LS_KEYS.forEach(k => {
    try{
      const raw = localStorage.getItem(k);
      if(raw){
        const old = JSON.parse(raw);
        old.forEach(p => {
          if(p && p.id && !p.id.startsWith('seed_')) migrated.push(p);
        });
        localStorage.removeItem(k);
      }
    }catch(e){}
  });
  if(migrated.length){
    try{ localStorage.setItem(LS_KEY, JSON.stringify(migrated)); }catch(e){}
  }
  return migrated;
}
function lsSaveAll(posts){
  try{ localStorage.setItem(LS_KEY, JSON.stringify(posts)); }catch(e){}
}

async function loadPosts(){
  /* Pull USER posts only — from platform storage and localStorage, merged. */
  let platform = [];
  try{
    if(window.storage && typeof window.storage.list === 'function'){
      const res = await window.storage.list('post:', true);
      const keys = (res && res.keys) || [];
      for(const k of keys){
        try{
          const r = await window.storage.get(k, true);
          if(r && r.value){
            const p = JSON.parse(r.value);
            /* skip any leftover seeds from earlier versions */
            if(p && p.id && !p.id.startsWith('seed_')) platform.push(p);
          }
        }catch(e){}
      }
    }
  }catch(e){}

  const local = lsLoad();
  const byId = new Map();
  [...platform, ...local].forEach(p => {
    if(!p || !p.id) return;
    const existing = byId.get(p.id);
    if(!existing || (p.likes?.length || 0) >= (existing.likes?.length || 0)){
      byId.set(p.id, p);
    }
  });
  userPosts = Array.from(byId.values());

  /* seeds always come from the in-memory generator, never stored */
  if(seedPosts.length === 0) seedPosts = generateSeeds();

  /* merged list for rendering — user posts first (more recent first), then seeds */
  allPosts = [...userPosts, ...seedPosts];
}

async function savePost(post){
  if(post.id && post.id.startsWith('seed_')) return; /* never persist seeds */
  try{
    if(window.storage && typeof window.storage.set === 'function'){
      await window.storage.set('post:' + post.id, JSON.stringify(post), true);
    }
  }catch(e){}
  const local = lsLoad();
  const idx = local.findIndex(p => p.id === post.id);
  if(idx >= 0) local[idx] = post;
  else local.push(post);
  lsSaveAll(local);
}

async function deletePostById(id){
  if(!id || id.startsWith('seed_')) return; /* placeholders are never deletable */
  try{
    if(window.storage && typeof window.storage.delete === 'function'){
      await window.storage.delete('post:' + id, true);
    }
  }catch(e){}
  const local = lsLoad().filter(p => p.id !== id);
  lsSaveAll(local);
  /* update in-memory state */
  userPosts = userPosts.filter(p => p.id !== id);
  allPosts = [...userPosts, ...seedPosts];
}

/* called by the delete button on a user's own post card */
async function deleteMyPost(postId){
  if(!currentUser) return;
  const post = allPosts.find(p => p.id === postId);
  if(!post) return;
  if(post.authorId !== currentUser.id) return;       /* can only delete own posts */
  if(postId.startsWith('seed_')) return;             /* can't delete placeholders */
  const ok = window.confirm('delete this post? this cannot be undone.');
  if(!ok) return;
  await deletePostById(postId);
  renderWall();
  updateStats();
}

async function refreshBoard(){
  await loadPosts();
  renderWall();
  updateStats();
}

function setFilter(f){
  currentFilter = f;
  document.querySelectorAll('.filter-pill').forEach(p => {
    p.classList.toggle('active', p.dataset.filter === f);
  });
  renderWall();
}

function renderWall(){
  const wall = document.getElementById('wall');
  if(!wall) return;

  let posts = allPosts.slice();
  if(currentFilter === 'recent') posts.sort((a, b) => b.created - a.created);
  else if(currentFilter === 'liked') posts.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
  else if(currentFilter === 'mine') posts = currentUser ? posts.filter(p => p.authorId === currentUser.id) : [];
  else posts.sort((a, b) => b.created - a.created);

  if(posts.length === 0){
    wall.style.columnCount = '1';
    const msg = currentFilter === 'mine'
      ? { h: 'no stories from you yet', p: 'post your first one' }
      : { h: 'the wall is empty', p: 'be the first to post your story' };
    wall.innerHTML = `
      <div class="empty-wall">
        <h3>${msg.h}</h3>
        <p>${msg.p}</p>
      </div>`;
    return;
  }

  wall.style.columnCount = '';
  wall.innerHTML = posts.map((p, i) => {
    const liked = currentUser && p.likes && p.likes.includes(currentUser.id);
    const altClass = i % 5 === 2 ? 'alt-1' : (i % 4 === 3 ? 'alt-2' : 'alt-3');
    const rot = ((i % 5) - 2) * 0.9;
    const initial = p.authorName.charAt(0).toUpperCase();
    const date = new Date(p.created).toLocaleDateString('en-GB', { day:'numeric', month:'short' });
    const isMine = currentUser && p.authorId === currentUser.id && !p.id.startsWith('seed_');
    const deleteBtn = isMine
      ? `<button class="card-delete" onclick="event.stopPropagation();deleteMyPost('${p.id}')" aria-label="Delete this post" title="Delete">×</button>`
      : '';
    return `
      <article class="post-card ${altClass}" style="--rot:${rot}deg" onclick="openPostDetail('${p.id}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openPostDetail('${p.id}');}">
        ${deleteBtn}
        <img class="post-img" src="${p.image}" alt="${escapeHtml(p.title)}" onerror="this.onerror=null;this.classList.add('img-missing');this.removeAttribute('src');" />
        <h3>${escapeHtml(p.title)}</h3>
        <p class="story">"${escapeHtml(p.story)}"</p>
        <div class="meta">
          <div class="author">
            <span class="avatar" style="background:${p.authorColor}">${initial}</span>
            <span>${escapeHtml(p.authorName)} · ${date}</span>
          </div>
          <button class="like-btn ${liked ? 'liked' : ''}" onclick="event.stopPropagation();toggleLike('${p.id}')">
            <span class="heart">${liked ? '♥' : '♡'}</span>
            <span>${p.likes?.length || 0}</span>
          </button>
        </div>
      </article>`;
  }).join('');
}

async function toggleLike(postId){
  if(!currentUser){ openAuth(); return; }
  const post = allPosts.find(p => p.id === postId);
  if(!post) return;
  post.likes = post.likes || [];
  const idx = post.likes.indexOf(currentUser.id);
  if(idx >= 0) post.likes.splice(idx, 1);
  else post.likes.push(currentUser.id);
  try{ await savePost(post); }catch(e){}
  renderWall();
  updateStats();
}

function updateStats(){
  const sp = document.getElementById('statPosts');
  const sl = document.getElementById('statLikes');
  const sa = document.getElementById('statAuthors');
  if(!sp) return;
  sp.textContent = allPosts.length;
  const totalLikes = allPosts.reduce((s, p) => s + (p.likes?.length || 0), 0);
  sl.textContent = totalLikes;
  sa.textContent = new Set(allPosts.map(p => p.authorId)).size;
}

/* ----- Composer ----- */
function openComposer(){
  if(!currentUser){ openAuth(); return; }
  pendingImage = null;
  const drop = document.getElementById('imgDrop');
  drop.classList.remove('has-img');
  drop.innerHTML = '<p>tap to upload an image</p><p class="small">jpg / png · max 2mb</p>';
  document.getElementById('postTitle').value = '';
  document.getElementById('postStory').value = '';
  document.getElementById('composerModal').hidden = false;
}
function closeComposer(){
  document.getElementById('composerModal').hidden = true;
}
function handleImgUpload(e){
  const f = e.target.files[0];
  if(!f) return;
  if(f.size > 2 * 1024 * 1024){ alert('Image too big — keep it under 2MB'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 800;
      let w = img.width, h = img.height;
      if(w > h && w > max){ h = h * max / w; w = max; }
      else if(h > max){ w = w * max / h; h = max; }
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      pendingImage = canvas.toDataURL('image/jpeg', 0.78);
      const drop = document.getElementById('imgDrop');
      drop.classList.add('has-img');
      drop.innerHTML = `<img src="${pendingImage}" alt="preview" />`;
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(f);
}
async function submitPost(){
  const title = document.getElementById('postTitle').value.trim();
  const story = document.getElementById('postStory').value.trim();
  if(!pendingImage){ alert('Need a photo of your tongue'); return; }
  if(!title || !story){ alert('Need a headline and a story'); return; }

  const btn = document.getElementById('submitPost');
  btn.disabled = true;
  btn.textContent = 'posting...';

  const post = {
    id: 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    authorId: currentUser.id,
    authorName: currentUser.name,
    authorColor: currentUser.color,
    title, story,
    image: pendingImage,
    likes: [],
    created: Date.now()
  };
  try{
    await savePost(post);
    userPosts.unshift(post);
    allPosts = [...userPosts, ...seedPosts];
    closeComposer();
    renderWall();
    updateStats();
  }catch(e){
    alert('Posting failed — try again');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Post →';
  }
}

/* ----- Placeholder posts — generated fresh on every page load, never persisted.
   Themed around the LiteDash sneaker line: lightweight performance running silhouettes
   with mesh uppers in white / orange / teal / multicolor colorways. */
function generateSeeds(){
  const seeds = [
    {
      title: "for bà ngoại",
      story: "she taught me to embroider before she forgot my name. this is the last flower she stitched. i wear her on my litedash now — soft on a fast shoe.",
      author: "linh.tran",
      color: "#F4C0D1",
      design: { type: "flower", litedash: "white", primary: "#F4C0D1", secondary: "#7A2A00" }
    },
    {
      title: "the day i quit",
      story: "14.02.2025 — the day i finally said no. inked the date on my litedash because every step since has been mine. running away has never felt this much like running toward.",
      author: "khangwalks",
      color: "#F35A0F",
      design: { type: "date", litedash: "orange", primary: "#0a0604", secondary: "#F35A0F", text: "14·02·25" }
    },
    {
      title: "for kibo 🤍",
      story: "my dog. 2009–2023. he ran beside me on every morning jog for fourteen years. printed his paw on the litedash so he keeps running with me.",
      author: "totoxx",
      color: "#9FE1CB",
      design: { type: "paw", litedash: "teal", primary: "#9FE1CB", secondary: "#0a0604" }
    },
    {
      title: "saigon → berlin",
      story: "three years away from home. mom shipped me litedash from district 1. embroidered the rivers of both cities on the tongues. i run the same kilometers, different skies.",
      author: "anhbui_",
      color: "#AFA9EC",
      design: { type: "rivers", litedash: "multi", primary: "#AFA9EC", secondary: "#0a0604" }
    },
    {
      title: "5k pb",
      story: "first sub-25 5k on these. felt like flying. drew the route map of mac dinh chi park where i broke it. these shoes know the way now.",
      author: "runner.kha",
      color: "#3DD9C5",
      design: { type: "route", litedash: "teal", primary: "#3DD9C5", secondary: "#0a0604" }
    },
    {
      title: "chamomile",
      story: "soft thing on a loud shoe. balance is everything. cream petals on white litedash mesh — quiet on chaos.",
      author: "jellyf1sh",
      color: "#C0DD97",
      design: { type: "flower", litedash: "white", primary: "#f4ead5", secondary: "#C0DD97" }
    },
    {
      title: "the storm i recorded",
      story: "painted the soundwave of a saigon monsoon onto my litedash. june 2024. now every step is part of a song only i can hear.",
      author: "minh.o",
      color: "#85B7EB",
      design: { type: "wave", litedash: "multi", primary: "#85B7EB", secondary: "#0a0604" }
    },
    {
      title: "không bước tới",
      story: "không bước tới, không gì mới. wrote it across the left tongue in my own handwriting. the right one is blank — for whatever shows up next.",
      author: "dat.r",
      color: "#F35A0F",
      design: { type: "text", litedash: "orange", primary: "#F35A0F", secondary: "#f4ead5", text: "KHÔNG\nBƯỚC TỚI" }
    },
    {
      title: "hanoi train street",
      story: "old quarter kid. drew the silhouette of train street on one tongue, long bien bridge on the other. running home, even when i'm not.",
      author: "ng.uyenphuong",
      color: "#F7C1C1",
      design: { type: "skyline", litedash: "white", primary: "#F7C1C1", secondary: "#0a0604" }
    },
    {
      title: "my best friend",
      story: "matching litedash with my best friend since secondary school. her initials on my left, mine on her left. forever 16 inside even at 22.",
      author: "ha.my",
      color: "#FAC775",
      design: { type: "text", litedash: "orange", primary: "#0a0604", secondary: "#FAC775", text: "H + M\n4ever" }
    },
    {
      title: "moonstone",
      story: "my birthstone. blue-white pattern hand-painted across the teal litedash colorway. people ask where i got them. i tell them they're not for sale.",
      author: "luna_v",
      color: "#85B7EB",
      design: { type: "stars", litedash: "teal", primary: "#85B7EB", secondary: "#f4ead5" }
    },
    {
      title: "mỹ khê 6pm",
      story: "the sky at my-khe beach at 6pm on a thursday in july. nothing happened that day. that's why i remember it. summer 2025, multicolor litedash, sand still inside.",
      author: "trungie",
      color: "#FAC775",
      design: { type: "stripes", litedash: "multi", primary: "#FAC775", secondary: "#F35A0F" }
    }
  ];

  return seeds.map((s, i) => ({
    id: 'seed_' + i,
    authorId: 'seed_' + s.author,
    authorName: s.author,
    authorColor: s.color,
    title: s.title,
    story: s.story,
    image: 'assets/images/image' + (i + 1) + '.jpg',
    likes: Array.from({ length: Math.floor(seedRandom(i*7) * 38) + 6 }, (_, k) => 'seed_l_' + i + '_' + k),
    created: Date.now() - (i * 86400000) - seedRandom(i*13) * 43200000
  }));
}

/* deterministic pseudo-random so seed posts have stable like counts and timestamps across reloads */
function seedRandom(n){
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}


/* ============================================
   POST DETAIL MODAL — click any card to expand
   ============================================ */
let detailPostId = null;

function openPostDetail(postId){
  const p = allPosts.find(x => x.id === postId);
  if(!p) return;
  detailPostId = postId;

  const img = document.getElementById('pdImg');
  img.classList.remove('img-missing');
  img.removeAttribute('src');
  /* set src AFTER clearing class so the onerror handler runs cleanly */
  img.alt = p.title;
  img.src = p.image;

  document.getElementById('pdTitle').textContent = p.title;
  const avatar = document.getElementById('pdAvatar');
  avatar.textContent = p.authorName.charAt(0).toUpperCase();
  avatar.style.background = p.authorColor;
  document.getElementById('pdAuthor').textContent = p.authorName;
  document.getElementById('pdDate').textContent = new Date(p.created)
    .toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' });
  document.getElementById('pdStory').textContent = '"' + p.story + '"';

  /* like button state */
  const likeBtn = document.getElementById('pdLike');
  const liked = currentUser && p.likes && p.likes.includes(currentUser.id);
  likeBtn.classList.toggle('liked', !!liked);
  likeBtn.querySelector('.heart').textContent = liked ? '♥' : '♡';
  document.getElementById('pdLikeCount').textContent = (p.likes?.length || 0);

  /* show delete button only on the current user's own non-seed post */
  const isMine = currentUser && p.authorId === currentUser.id && !p.id.startsWith('seed_');
  document.getElementById('pdDelete').hidden = !isMine;

  document.getElementById('postDetailModal').hidden = false;
  document.body.style.overflow = 'hidden';

  /* esc to close */
  document.addEventListener('keydown', detailKeyHandler);
}

function closePostDetail(e){
  /* if invoked via a click event, only close when the backdrop itself was clicked.
     when called without args (close button, Escape), always close. */
  if(e && e.target && !e.target.classList.contains('post-detail-backdrop')) return;
  document.getElementById('postDetailModal').hidden = true;
  document.body.style.overflow = '';
  detailPostId = null;
  document.removeEventListener('keydown', detailKeyHandler);
}

function detailKeyHandler(e){
  if(e.key === 'Escape') closePostDetail();
}

async function toggleLikeFromModal(){
  if(!detailPostId) return;
  await toggleLike(detailPostId);
  /* refresh modal's like state */
  const p = allPosts.find(x => x.id === detailPostId);
  if(!p) return;
  const liked = currentUser && p.likes && p.likes.includes(currentUser.id);
  const likeBtn = document.getElementById('pdLike');
  likeBtn.classList.toggle('liked', !!liked);
  likeBtn.querySelector('.heart').textContent = liked ? '♥' : '♡';
  document.getElementById('pdLikeCount').textContent = (p.likes?.length || 0);
}

async function deleteFromModal(){
  if(!detailPostId) return;
  const id = detailPostId;
  /* deleteMyPost confirms internally and re-renders the wall */
  await deleteMyPost(id);
  /* if deletion succeeded the post is gone; close the modal */
  if(!allPosts.find(p => p.id === id)) closePostDetail();
}
