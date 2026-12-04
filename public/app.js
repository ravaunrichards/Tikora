const $ = s => document.querySelector(s);

const uiIcon = name => {
  const paths = {
    sparkles:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1Z"/>',
    brain:'<path d="M12 18V5a3 3 0 0 0-5.8-1A4 4 0 0 0 4 11a4 4 0 0 0 2 7.5A3.5 3.5 0 0 0 12 18Z"/><path d="M12 18V5a3 3 0 0 1 5.8-1A4 4 0 0 1 20 11a4 4 0 0 1-2 7.5A3.5 3.5 0 0 1 12 18Z"/><path d="M8 8h.01M16 8h.01M7 14h.01M17 14h.01"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    film:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M17 3v18M3 8h4m-4 8h4m10-8h4m-4 8h4"/>',
    shopping:'<path d="M3 3h2l2.4 12.5a2 2 0 0 0 2 1.5h8.8a2 2 0 0 0 2-1.6L22 8H6"/><circle cx="10" cy="21" r="1"/><circle cx="18" cy="21" r="1"/>',
    gamepad:'<path d="M6 12h4m-2-2v4m7-2h.01M18 11h.01"/><path d="M6 7h12a4 4 0 0 1 3.9 4.9l-1 4a3 3 0 0 1-4.8 1.6L14 16H10l-2.1 1.5a3 3 0 0 1-4.8-1.6l-1-4A4 4 0 0 1 6 7Z"/>',
    message:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
    page:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
    wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h.01"/>',
    megaphone:'<path d="m3 11 18-5v12L3 13v-2Z"/><path d="m7 14 2 7h4l-2-6"/>',
    bookmark:'<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4Z"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1.1-1.8 1.4-1.8 3.2M12 17h.01"/>',
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
    video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3Z"/>',
    image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    smile:'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
    edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
    comment:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>',
    share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.4"/>',
    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    camera:'<path d="M14 4h-4L8 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-4Z"/><circle cx="12" cy="13" r="3"/>',
    video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3Z"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    store:'<path d="M3 10h18l-1.5-6h-15Z"/><path d="M5 10v10h14V10M9 20v-6h6v6"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
    bookmark:'<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4Z"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9L16 21h-8l-.3-2.1a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9L8 3h8l.3 2.1a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1-.1 2.1Z"/>',
    shield:'<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1.1-1.8 1.4-1.8 3.2M12 17h.01"/>',
    heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
    thumb:'<path d="M7 10v12H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h3Zm0 0 5-8a3 3 0 0 1 2 3v4h5a3 3 0 0 1 3 3l-2 8a3 3 0 0 1-3 2H7"/>',
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    message:'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>'
  };
  return '<svg class="ui-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false">'+(paths[name]||paths.edit)+'</svg>';
};

const state = { user:null, view:'feed', feed:[], people:[], groups:[], notifications:[], conversations:[], activeConversation:null, profile:null, searchResults:null, profileDetails:null };

const featureLinks = [
 {id:'meta-ai',label:'Meta AI',icon:'sparkles',description:'AI-powered assistance and discovery for TIKORA.',status:'planned'},
 {id:'memories',label:'Memories',icon:'clock',description:'Revisit posts and moments from this date in previous years.',status:'planned'},
 {id:'saved',label:'Saved',icon:'bookmark',description:'A private place for posts, links and media you choose to save.',status:'planned'},
 {id:'ads-manager',label:'Ads Manager',icon:'megaphone',description:'Create, manage and measure advertising campaigns.',status:'planned'},
 {id:'creator-dashboard',label:'Creator Dashboard',icon:'video',description:'Creator insights, audience growth and publishing tools.',status:'planned'},
 {id:'events',label:'Events',icon:'calendar',description:'Discover, create and manage community events.',status:'planned'},
 {id:'feeds',label:'Feeds',icon:'users',description:'Browse posts from friends, pages and followed communities.',status:'planned'},
 {id:'gaming-video',label:'Gaming Video',icon:'film',description:'Watch gaming streams and creator video content.',status:'planned'},
 {id:'marketplace',label:'Marketplace',icon:'shopping',description:'Discover items listed by the TIKORA community.',status:'planned'},
 {id:'messenger-kids',label:'Messenger Kids',icon:'message',description:'A parent-managed messaging experience for younger users.',status:'planned'},
 {id:'orders-payments',label:'Orders and Payments',icon:'wallet',description:'Review purchases, orders, payment methods and receipts.',status:'planned'},
 {id:'pages',label:'Pages',icon:'page',description:'Create and manage public pages for organizations and creators.',status:'planned'},
 {id:'play-games',label:'Play Games',icon:'gamepad',description:'Discover casual games and community play experiences.',status:'planned'},
 {id:'reels',label:'Reels',icon:'film',description:'Explore short-form videos shared by the community.',status:'planned'},
 {id:'support',label:'Support',icon:'help',description:'Find help with your account, safety and platform features.',status:'planned'},
 {id:'your-ad-activity',label:'Your Ad Activity',icon:'megaphone',description:'Review advertising interactions and personalization controls.',status:'planned'}
];

const fallbackAvatar = name => `https://ui-avatars.com/api/?name=${encodeURIComponent(name||'User')}&background=dce8fb&color=2457a7&size=128`;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const avatar = u => esc(u?.avatar || fallbackAvatar(u?.name));
const timeAgo = date => {const sec=Math.max(0,(Date.now()-new Date(date).getTime())/1000);if(sec<60)return 'Just now';if(sec<3600)return `${Math.floor(sec/60)}m`;if(sec<86400)return `${Math.floor(sec/3600)}h`;if(sec<604800)return `${Math.floor(sec/86400)}d`;return new Date(date).toLocaleDateString();};
async function api(path, options={}) { const res=await fetch('/api'+path,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});let data={};try{data=await res.json()}catch{}if(!res.ok)throw new Error(data.error||`Request failed (${res.status})`);return data; }
let toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2800)}
function showAuth(){ $('#app').classList.add('hidden');$('#auth-screen').classList.remove('hidden'); }
function showApp(){ $('#auth-screen').classList.add('hidden');$('#app').classList.remove('hidden');$('#top-avatar').src=avatar(state.user);$('#account-menu-avatar').src=avatar(state.user);$('#account-menu-name').textContent=state.user.name;$('#rail-avatar').src=avatar(state.user);$('#rail-name').textContent=state.user.name; }

function renderFeatureNavigation(){
 const expanded=localStorage.getItem('tikora:sidebar-expanded')==='true';
 const roots=[$('#feature-nav-items'),$('#mobile-feature-nav-items')].filter(Boolean);
 const toggles=[$('#feature-nav-toggle'),$('#mobile-feature-nav-toggle')].filter(Boolean);
 roots.forEach(root=>{
  root.innerHTML=featureLinks.map((item,index)=>`<button class="rail-link feature-link ${expanded||index<5?'':'feature-extra'}" data-feature="${item.id}" type="button">${uiIcon(item.icon)}<span>${item.label}</span></button>`).join('');
  root.querySelectorAll('[data-feature]').forEach(button=>button.addEventListener('click',()=>activateNav('feature:'+button.dataset.feature)));
 });
 toggles.forEach(toggle=>{
  toggle.querySelector('.toggle-label').textContent=expanded?'See Less':'See More';
  toggle.querySelector('.toggle-chevron').textContent=expanded?'⌃':'⌄';
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.onclick=()=>{localStorage.setItem('tikora:sidebar-expanded',String(!expanded));renderFeatureNavigation()};
 });
}
async function renderEvents(){
 activateSilent('feature:events');
 const data=await api('/events');
 const events=data.events||[];
 const cards=events.map(e=>{
  const date=new Date(e.starts_at);
  const end=e.ends_at?new Date(e.ends_at):null;
  return `<article class="card event-card">
   <div class="event-date"><strong>${date.toLocaleDateString(undefined,{day:'2-digit'})}</strong><span>${date.toLocaleDateString(undefined,{month:'short',year:'numeric'})}</span></div>
   <div class="event-content"><div class="event-meta">${e.visibility==='private'?'Private event':'Public event'} · ${e.location?esc(e.location):'Location to be announced'}</div>
    <h3>${esc(e.title)}</h3><p>${esc(e.description||'')}</p>
    <small>${date.toLocaleString()} ${end?' – '+end.toLocaleString():''}</small>
    <div class="event-actions">${e.myRsvp?'<span class="rsvp-state">Your response: '+esc(e.myRsvp)+'</span>':''}
     ${e.visibility==='public'?'<button class="secondary" data-event-rsvp="'+esc(e.id)+'" data-rsvp-status="interested">Interested</button><button class="primary" data-event-rsvp="'+esc(e.id)+'" data-rsvp-status="going">Going</button>':''}
    </div>
   </div>
  </article>`;
 }).join('');
 setContent(`<div class="page-heading"><h1>Events</h1><button class="primary" id="create-event">＋ Create event</button></div>
 <section class="card welcome"><h1>Discover and plan together</h1><p>Create community events, share the details and let people RSVP.</p></section>
 <div class="events-list">${cards||'<section class="card empty-state"><h3>No events yet</h3><p>There are no public events to show. Create the first one.</p></section>'}</div>`);
 $('#create-event').onclick=()=>openEventModal();
 document.querySelectorAll('[data-event-rsvp]').forEach(button=>button.addEventListener('click',async()=>{
  try{await api('/events/'+button.dataset.eventRsvp+'/rsvp',{method:'POST',body:JSON.stringify({status:button.dataset.rsvpStatus})});toast('Your RSVP was saved.');await renderEvents()}
  catch(err){toast(err.message)}
 }));
}
function openEventModal(){
 const modal=document.createElement('div');modal.className='modal-backdrop';
 modal.innerHTML=`<section class="modal"><div class="modal-head"><h2>Create an event</h2><button class="modal-close" type="button" aria-label="Close">×</button></div>
 <form class="modal-body" id="event-form">
  <div class="field"><label>Event name</label><input name="title" required minlength="3" maxlength="120" placeholder="Community meetup"></div>
  <div class="field"><label>Description</label><textarea name="description" maxlength="2000" placeholder="What is happening?"></textarea></div>
  <div class="field"><label>Location</label><input name="location" maxlength="200" placeholder="Venue or online"></div>
  <div class="field"><label>Starts</label><input name="starts_at" type="datetime-local" required></div>
  <div class="field"><label>Ends (optional)</label><input name="ends_at" type="datetime-local"></div>
  <div class="field"><label>Visibility</label><select name="visibility"><option value="public">Public</option><option value="private">Private</option></select></div>
  <div class="field"><label>Capacity (optional)</label><input name="capacity" type="number" min="1" max="100000"></div>
  <div class="modal-actions"><button type="button" class="secondary modal-cancel">Cancel</button><button class="primary" type="submit">Create event</button></div>
 </form></section>`;
 document.body.append(modal);
 modal.querySelectorAll('.modal-close,.modal-cancel').forEach(b=>b.onclick=()=>modal.remove());
 modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});
 modal.querySelector('form').onsubmit=async e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(e.currentTarget));
  values.starts_at=new Date(values.starts_at).toISOString();
  values.ends_at=values.ends_at?new Date(values.ends_at).toISOString():null;
  values.capacity=values.capacity?Number(values.capacity):null;
  try{await api('/events',{method:'POST',body:JSON.stringify(values)});modal.remove();toast('Event created.');await renderEvents()}
  catch(err){toast(err.message)}
 };
}
function renderFeaturePage(id){
 const item=featureLinks.find(link=>link.id===id);
 if(!item){setContent('<section class="card empty-state"><h3>Feature not found</h3></section>');return}
 const live=item.id==='feeds';
 setContent(`<section class="card feature-page"><div class="feature-page-icon">${uiIcon(item.icon)}</div><div class="page-heading"><h1>${item.label}</h1></div><p>${item.description}</p><div class="feature-status"><strong>${live?'Available':'Not yet available'}</strong><span>${live?'Open the main feed to see recent community posts.':'This destination is reserved in navigation, but its full product workflow has not been implemented yet.'}</span></div><div class="feature-actions"><button class="primary" id="feature-home">Go to Home Feed</button>${item.id==='support'?'<button class="secondary" id="feature-help">Contact support</button>':''}</div></section>`);
 $('#feature-home')?.addEventListener('click',()=>activateNav('feed'));
 $('#feature-help')?.addEventListener('click',()=>toast('Support contact options are not configured yet.'));
}

function syncPageLayout(){document.body.classList.toggle('home-view',state.view==='feed');}
function activateNav(view,{navigate=true}={}){state.view=view;syncPageLayout();document.querySelectorAll('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));if(navigate)history.pushState({view},'',view==='feed'?'/':view.startsWith('feature:')?'/#/feature/'+view.slice(8):'/#/'+view);renderView();}
function setContent(html){$('#main-content').innerHTML=html;}
function storyRow(){const others=state.people.slice(0,5);return `<div class="stories"><button class="story story-add" id="story-create"><span class="add-circle">${uiIcon('camera')}</span><strong>Create a story</strong></button>${others.map((p,i)=>`<button class="story" data-profile="${esc(p.id)}"><img src="${avatar(p)}" alt=""><strong>${esc(p.name.split(' ')[0])}</strong></button>`).join('')}</div>`;}
function composer(){return `<section class="card"><div class="composer-top"><img class="avatar" src="${avatar(state.user)}" alt=""><button class="composer-open" id="open-composer">What's on your mind, ${esc(state.user.name.split(' ')[0])}?</button></div><div class="composer-actions"><button id="post-photo" class="photo">${uiIcon('image')} Photo / link</button><button id="post-feeling" class="feeling">${uiIcon('smile')} Feeling / activity</button><button id="post-text">${uiIcon('edit')} Write post</button></div></section>`;}
function postCard(post){const author=post.author||{}, comments=post.comments||[];return `<article class="card post" data-post="${esc(post.id)}"><div class="post-head"><img class="avatar" data-profile="${esc(author.id||'')}" src="${avatar(author)}" alt=""><div class="post-author"><strong data-profile="${esc(author.id||'')}">${esc(author.name||'Community member')}</strong><small>${timeAgo(post.createdAt)} · ${uiIcon('users')}</small></div><button class="post-menu" aria-label="Post options" data-post-menu="${esc(post.id)}">···</button></div>${post.text?`<div class="post-text">${esc(post.text)}</div>`:''}${post.imageUrl?`<img class="post-image" loading="lazy" src="${esc(post.imageUrl)}" alt="Post attachment" onerror="this.style.display='none'">`:''}<div class="post-stats"><span>👍 ${post.reactionCount||0} ${post.reactionCount===1?'reaction':'reactions'}</span><span>${comments.length} comments</span></div><div class="post-actions"><button class="${post.myReaction?'liked':''}" data-react="${esc(post.id)}">${post.myReaction==='love'?uiIcon('heart'):uiIcon('thumb')} ${post.myReaction?esc(post.myReaction[0].toUpperCase()+post.myReaction.slice(1)):'Like'}</button><button data-focus-comment="${esc(post.id)}">${uiIcon('comment')} Comment</button><button data-share="${esc(post.id)}">${uiIcon('share')} Share</button></div>${comments.length?`<div class="comments">${comments.slice(-3).map(c=>`<div class="comment"><img class="avatar" src="${avatar(c.author)}" alt=""><div class="comment-bubble"><strong>${esc(c.author?.name||'Member')}</strong>${esc(c.text)}</div></div>`).join('')}</div>`:''}<form class="comment-form" data-comment-form="${esc(post.id)}"><img class="avatar" src="${avatar(state.user)}" alt=""><input name="text" maxlength="2000" placeholder="Write a comment…" aria-label="Write a comment" required><button type="submit" aria-label="Send comment">${uiIcon('send')}</button></form></article>`;}
function bindFeed(){ $('#open-composer')?.addEventListener('click',()=>openComposer());$('#post-text')?.addEventListener('click',()=>openComposer());$('#post-photo')?.addEventListener('click',()=>openComposer(true));$('#post-feeling')?.addEventListener('click',()=>openComposer());$('#story-create')?.addEventListener('click',()=>toast('Story publishing is planned for a future iteration.'));document.querySelectorAll('[data-profile]').forEach(el=>el.addEventListener('click',()=>el.dataset.profile&&openProfile(el.dataset.profile)));document.querySelectorAll('[data-react]').forEach(el=>el.addEventListener('click',async()=>{try{await api(`/posts/${el.dataset.react}/reactions`,{method:'POST',body:JSON.stringify({reaction:'like'})});await loadFeed();renderFeed();}catch(e){toast(e.message)}}));document.querySelectorAll('[data-comment-form]').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const input=form.elements.text;try{await api(`/posts/${form.dataset.commentForm}/comments`,{method:'POST',body:JSON.stringify({text:input.value})});await loadFeed();renderFeed();}catch(err){toast(err.message)}}));document.querySelectorAll('[data-focus-comment]').forEach(el=>el.addEventListener('click',()=>document.querySelector(`[data-comment-form="${el.dataset.focusComment}"] input`)?.focus()));document.querySelectorAll('[data-share]').forEach(el=>el.addEventListener('click',async()=>{const post=state.feed.find(p=>p.id===el.dataset.share);try{await navigator.clipboard.writeText(`${location.origin}/#post-${post.id}`);toast('Post link copied.')}catch{toast('Copy this page URL to share the post.')}}));document.querySelectorAll('[data-post-menu]').forEach(el=>el.addEventListener('click',()=>toast('Post options: use the reaction and comment controls.')));}
async function loadFeed(){state.feed=(await api('/feed')).posts;}
async function renderFeed(){state.view='feed';setContent(`<section class="card welcome"><h1>Good to see you, ${esc(state.user.name.split(' ')[0])} 👋</h1><p>Your community is here. Catch up and share something good.</p></section>${composer()}<div class="feed-header"><h2>Recent posts</h2><select id="feed-sort" class="sort-select" aria-label="Feed sort"><option value="new">Most recent</option><option value="old">Oldest first</option></select></div><div id="feed-list">${state.feed.length?state.feed.map(postCard).join(''):`<section class="card empty-state"><div class="empty-icon">${uiIcon('heart')}</div><h3>Your feed starts here</h3><p>Share your first post or connect with people to see updates.</p></section>`}</div>`);bindFeed();$('#feed-sort')?.addEventListener('change',e=>{const posts=[...state.feed].sort((a,b)=>e.target.value==='old'?new Date(a.createdAt)-new Date(b.createdAt):new Date(b.createdAt)-new Date(a.createdAt));$('#feed-list').innerHTML=posts.map(postCard).join('');bindFeed()});}
function openComposer(withImage=false){const modal=document.createElement('div');modal.className='modal-backdrop';modal.innerHTML=`<section class="modal composer-modal"><div class="modal-head"><h2>Create a post</h2><button class="modal-close" aria-label="Close">×</button></div><form class="modal-body" id="create-post-form"><div class="post-head"><img class="avatar" src="${avatar(state.user)}" alt=""><div class="post-author"><strong>${esc(state.user.name)}</strong><small>◉ Anyone can see this</small></div></div><div class="field"><textarea name="text" maxlength="5000" placeholder="What's on your mind?" aria-label="Post text"></textarea></div><div class="field"><label for="image-url">Image URL (optional, HTTPS)</label><input id="image-url" name="imageUrl" type="url" placeholder="https://example.com/photo.jpg" value=""></div><div class="modal-actions"><button type="button" class="secondary modal-cancel">Cancel</button><button type="submit" class="primary">Publish</button></div></form></section>`;document.body.append(modal);modal.querySelector('.modal-close').onclick=()=>modal.remove();modal.querySelector('.modal-cancel').onclick=()=>modal.remove();if(withImage)modal.querySelector('[name=imageUrl]').focus();else modal.querySelector('[name=text]').focus();modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});modal.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));try{await api('/posts',{method:'POST',body:JSON.stringify(data)});modal.remove();await loadFeed();await renderFeed();toast('Your post is published.');}catch(err){toast(err.message)}});}
async function loadPeople(){state.people=(await api('/users')).users;}
function peopleCard(p){const label=p.friendship==='accepted'?'Friends':p.friendship==='pending'?'Request sent':p.friendship==='incoming'?'Respond':'Add friend';return `<article class="card person-card"><div class="person-cover"></div><div class="person-card-content"><img class="avatar" src="${avatar(p)}" alt=""><h3>${esc(p.name)}</h3><p>${esc(p.bio||'Connect and get to know each other.')}</p><button class="mini-btn" data-add-friend="${esc(p.id)}" ${p.friendship==='accepted'||p.friendship==='pending'?'disabled':''}>${label}</button></div></article>`;}
function bindPeople(){document.querySelectorAll('[data-add-friend]').forEach(btn=>btn.addEventListener('click',async()=>{try{await api(`/friends/${btn.dataset.addFriend}/request`,{method:'POST',body:'{}'});toast('Friend request sent.');await loadPeople();renderFriends();}catch(e){toast(e.message)}}));document.querySelectorAll('[data-profile]').forEach(el=>el.addEventListener('click',()=>openProfile(el.dataset.profile)));}
async function renderFriends(){activateSilent('friends');await loadPeople();const f=await api('/friends');const incoming=f.incoming.map(p=>({...p,friendship:'incoming'}));const others=state.people.filter(p=>p.friendship!=='accepted');setContent(`<div class="page-heading"><h1>Friends</h1><span class="text-button">People you may know</span></div>${incoming.length?`<section class="card"><h3>Friend requests</h3><div class="people-grid">${incoming.map(p=>`<article class="card person-card"><div class="person-cover"></div><div class="person-card-content"><img class="avatar" src="${avatar(p)}" alt=""><h3>${esc(p.name)}</h3><p>Wants to connect with you</p><button class="primary full" data-accept-friend="${esc(p.id)}">Confirm</button></div></article>`).join('')}</div></section>`:''}<div class="feed-header"><h2>People you may know</h2></div><div class="people-grid">${others.length?others.map(peopleCard).join(''):`<section class="card empty-state"><h3>You're all caught up</h3><p>There are no new people to suggest right now.</p></section>`}</div><section class="card"><h2>Friends (${f.friends.length})</h2>${f.friends.length?f.friends.map(p=>`<div class="person-row" style="margin:12px 0"><img class="avatar" src="${avatar(p)}" alt=""><div class="person-meta"><strong>${esc(p.name)}</strong><small>@${esc(p.username)}</small></div><button class="mini-btn" data-profile="${esc(p.id)}">View profile</button></div>`).join(''):'<p class="muted">Your confirmed friends will appear here.</p>'}</section>`);bindPeople();document.querySelectorAll('[data-accept-friend]').forEach(btn=>btn.addEventListener('click',async()=>{try{await api(`/friends/${btn.dataset.acceptFriend}/accept`,{method:'POST',body:'{}'});toast('Friend request accepted.');renderFriends()}catch(e){toast(e.message)}}));}
function activateSilent(view){state.view=view;syncPageLayout();document.querySelectorAll('[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));}
async function loadGroups(){state.groups=(await api('/groups')).groups;}
async function renderGroups(){activateSilent('groups');await loadGroups();setContent(`<div class="page-heading"><h1>Groups</h1><button class="primary" id="create-group">＋ Create group</button></div><section class="card welcome"><h1>Find your people</h1><p>Join communities around your interests or start your own.</p></section><div class="groups-grid">${state.groups.map(g=>`<article class="card group-card"><div class="group-icon">${uiIcon('users')}</div><h3>${esc(g.name)}</h3><p>${esc(g.description||'A community for members to connect.')}</p><small>${g.members.length} members · Created by ${esc(g.owner?.name||'member')}</small><button class="${g.isMember?'secondary':'primary'} full" data-join-group="${esc(g.id)}" ${g.isMember?'disabled':''}>${g.isMember?'Joined':'Join group'}</button></article>`).join('')}</div>`);$('#create-group').onclick=()=>openGroupModal();document.querySelectorAll('[data-join-group]').forEach(btn=>btn.addEventListener('click',async()=>{try{await api(`/groups/${btn.dataset.joinGroup}/join`,{method:'POST',body:'{}'});toast('You joined the group.');await renderGroups()}catch(e){toast(e.message)}}));}
function openGroupModal(){const modal=document.createElement('div');modal.className='modal-backdrop';modal.innerHTML=`<section class="modal"><div class="modal-head"><h2>Create a group</h2><button class="modal-close">×</button></div><form class="modal-body" id="group-form"><div class="field"><label>Group name</label><input name="name" minlength="3" maxlength="80" required placeholder="e.g. Local book club"></div><div class="field"><label>Description</label><textarea name="description" maxlength="500" placeholder="What brings this community together?"></textarea></div><div class="modal-actions"><button type="button" class="secondary modal-cancel">Cancel</button><button class="primary">Create group</button></div></form></section>`;document.body.append(modal);modal.querySelectorAll('.modal-close,.modal-cancel').forEach(b=>b.onclick=()=>modal.remove());modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});modal.querySelector('form').onsubmit=async e=>{e.preventDefault();try{await api('/groups',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});modal.remove();toast('Group created.');renderGroups()}catch(err){toast(err.message)}};}
async function openProfile(id){try{const data=await api(`/users/${id}`);state.profile=data;state.view='profile';history.pushState({view:'profile',id},'',`/#/profile/${encodeURIComponent(id)}`);renderProfile(data)}catch(e){toast(e.message)}}
function renderProfile(data){activateSilent('profile');const u=data.user,isMe=u.id===state.user.id;setContent(`<section class="card" style="padding:0;overflow:hidden"><div class="profile-cover" style="${u.cover?`background-image:url('${esc(u.cover)}')`:''}"></div><div class="profile-info"><img class="avatar" src="${avatar(u)}" alt=""><div class="profile-info-main"><h1>${esc(u.name)}</h1><p>@${esc(u.username)}</p><p>${esc(u.bio||'')}</p><p>${esc(u.location||'')}</p></div>${isMe?'<button class="secondary profile-edit" id="edit-profile">Edit profile</button>':data.friendship!=='accepted'?`<button class="primary profile-edit" id="profile-add-friend">${data.friendship==='pending'?'Request sent':'Add friend'}</button>`:'<span class="success profile-edit">✓ Friends</span>'}</div><div class="profile-tabs"><button class="active">Posts</button><button id="profile-about-tab">About</button><button id="profile-friends-tab">Friends</button></div></section><div class="profile-body"><div class="card profile-about"><h3>About</h3><p>${uiIcon('pin')} ${esc(u.location||'Location not added')}</p><p>${uiIcon('edit')} ${esc(u.bio||'No bio yet.')}</p><p>${uiIcon('clock')} Joined ${new Date(u.createdAt).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</p></div><div><div class="card"><div class="composer-top"><img class="avatar" src="${avatar(state.user)}" alt=""><button class="composer-open" id="profile-composer">Share an update</button></div></div>${data.posts.length?data.posts.map(postCard).join(''):'<section class="card empty-state"><h3>No posts yet</h3><p>Posts shared by this profile will appear here.</p></section>'}</div></div>`);bindFeed();$('#edit-profile')?.addEventListener('click',()=>openEditProfile(u));$('#profile-add-friend')?.addEventListener('click',async()=>{try{await api(`/friends/${u.id}/request`,{method:'POST',body:'{}'});toast('Friend request sent.');openProfile(u.id)}catch(e){toast(e.message)}});$('#profile-composer')?.addEventListener('click',()=>openComposer());$('#profile-about-tab')?.addEventListener('click',()=>document.querySelector('.profile-about')?.scrollIntoView({behavior:'smooth'}));$('#profile-friends-tab')?.addEventListener('click',()=>activateNav('friends'));}
async function openEditProfile(u){
 let details={};
 try{details=(await api('/users/me/details')).details||{}}catch(e){toast('Profile details could not be loaded: '+e.message);return}
 const modal=document.createElement('div');modal.className='modal-backdrop';
 modal.innerHTML=`<section class="modal profile-editor-modal"><div class="modal-head"><h2>Edit profile</h2><button class="modal-close" type="button" aria-label="Close">×</button></div>
 <form class="modal-body" id="edit-profile-form">
 <h3>Personal details</h3>
 <div class="field"><label>Display name</label><input name="name" maxlength="120" value="${esc(u.name)}" required></div>
 <div class="field"><label>Bio / Intro</label><textarea name="bio" maxlength="500">${esc(u.bio||'')}</textarea></div>
 <div class="field"><label>Location</label><input name="location" maxlength="120" value="${esc(u.location||'')}"></div>
 <div class="field"><label>Hometown</label><input name="hometown" maxlength="120" value="${esc(details.hometown||'')}"></div>
 <div class="field"><label>Work</label><input name="work" maxlength="160" value="${esc(details.work||'')}"></div>
 <div class="field"><label>Education</label><input name="education" maxlength="160" value="${esc(details.education||'')}"></div>
 <div class="field"><label>Relationship status</label><input name="relationship_status" maxlength="60" value="${esc(details.relationship_status||'')}"></div>
 <div class="field"><label>Interests (comma separated)</label><textarea name="interests">${esc((details.interests||[]).join(', '))}</textarea></div>
 <div class="field"><label>Hobbies (comma separated)</label><textarea name="hobbies">${esc((details.hobbies||[]).join(', '))}</textarea></div>
 <div class="field"><label>Website (HTTPS)</label><input name="website" type="url" value="${esc(details.website||'')}" placeholder="https://example.com"></div>
 <h3>Contact information</h3>
 <div class="field"><label>Phone number</label><input name="phone_number" type="tel" maxlength="40" value="${esc(details.phone_number||'')}"></div>
 <div class="field"><label>Phone visibility</label><select name="phone_visibility"><option value="private">Only me</option><option value="friends">Friends</option><option value="public">Public</option></select></div>
 <h3>Privacy and tagging</h3>
 <div class="field"><label>Email visibility</label><select name="email_visibility"><option value="private">Only me</option><option value="friends">Friends</option><option value="public">Public</option></select></div>
 <div class="field"><label>Profile visibility</label><select name="profile_visibility"><option value="public">Public</option><option value="friends">Friends</option><option value="private">Only me</option></select></div>
 <div class="field"><label>Friend list visibility</label><select name="friend_list_visibility"><option value="friends">Friends</option><option value="public">Public</option><option value="private">Only me</option></select></div>
 <label class="setting-check"><input type="checkbox" name="review_tagged_posts"> Review posts you're tagged in before they appear on your profile</label>
 <label class="setting-check"><input type="checkbox" name="review_tags"> Review tags people add to your posts</label>
 <h3>Profile photos</h3>
 <div class="field"><label>Avatar image URL (HTTPS)</label><input name="avatar" type="url" value="${esc(u.avatar||'')}" placeholder="https://..."></div>
 <div class="field"><label>Cover image URL (HTTPS)</label><input name="cover" type="url" value="${esc(u.cover||'')}" placeholder="https://..."></div>
 <div class="modal-actions"><button type="button" class="secondary modal-cancel">Cancel</button><button class="primary" type="submit">Save changes</button></div>
 </form></section>`;
 document.body.append(modal);
 const form=modal.querySelector('form');
 for(const [name,value] of Object.entries({phone_visibility:details.phone_visibility||'private',email_visibility:details.email_visibility||'private',profile_visibility:details.profile_visibility||'public',friend_list_visibility:details.friend_list_visibility||'friends'})){form.elements[name].value=value}
 form.elements.review_tagged_posts.checked=details.review_tagged_posts!==false;
 form.elements.review_tags.checked=details.review_tags!==false;
 modal.querySelectorAll('.modal-close,.modal-cancel').forEach(b=>b.onclick=()=>modal.remove());
 modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});
 form.onsubmit=async e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(form));
  const base={name:values.name,bio:values.bio,location:values.location,avatar:values.avatar,cover:values.cover};
  const detailPayload={};
  for(const key of ['hometown','work','education','relationship_status','website','phone_number','phone_visibility','email_visibility','profile_visibility','friend_list_visibility'])detailPayload[key]=values[key]||'';
  for(const key of ['interests','hobbies'])detailPayload[key]=values[key].split(',').map(v=>v.trim()).filter(Boolean);
  detailPayload.review_tagged_posts=form.elements.review_tagged_posts.checked;
  detailPayload.review_tags=form.elements.review_tags.checked;
  try{
   const updated=await api('/users/me',{method:'PATCH',body:JSON.stringify(base)});
   const saved=await api('/users/me/details',{method:'PATCH',body:JSON.stringify(detailPayload)});
   state.user=updated.user;state.profileDetails=saved.details;modal.remove();showApp();await openProfile(state.user.id);toast('Profile and privacy settings saved.');
  }catch(err){toast(err.message)}
 };
}
async function renderMessages(){activateSilent('messages');state.conversations=(await api('/messages')).conversations;const peer=state.conversations.find(c=>c.user.id===state.activeConversation)||state.conversations[0];state.activeConversation=peer?.user.id||null;setContent(`<div class="page-heading"><h1>Messages</h1></div><section class="card" style="padding:0;overflow:hidden"><div class="message-layout"><aside class="message-peers">${state.conversations.length?state.conversations.map(c=>`<button class="conversation ${c.user.id===state.activeConversation?'active':''}" data-conversation="${esc(c.user.id)}"><img class="avatar" src="${avatar(c.user)}" alt=""><span><strong>${esc(c.user.name.split(' ')[0])}</strong><small>${esc(c.messages.at(-1)?.text||'Open chat')}</small></span></button>`).join(''):'<p style="font-size:11px;color:var(--muted)">No chats yet. Visit Friends to connect.</p>'}</aside><div class="message-area">${peer?`<div class="post-head" style="padding-bottom:10px;border-bottom:1px solid var(--line)"><img class="avatar" src="${avatar(peer.user)}" alt=""><div class="post-author"><strong>${esc(peer.user.name)}</strong><small>@${esc(peer.user.username)}</small></div></div><div class="message-scroll" id="message-scroll">${peer.messages.map(m=>`<div class="message-bubble ${m.from===state.user.id?'mine':''}">${esc(m.text)}<small>${timeAgo(m.createdAt)}</small></div>`).join('')}</div><form class="message-send" id="message-form"><input name="text" maxlength="3000" placeholder="Write a message…" required><button type="submit" aria-label="Send message">${uiIcon('send')}</button></form>`:`<div class="empty-state"><div class="empty-icon">${uiIcon('message')}</div><h3>Your messages</h3><p>Start a conversation by connecting with another member.</p><button class="primary" id="go-friends">Find people</button></div>`}</div></div></section>`);document.querySelectorAll('[data-conversation]').forEach(btn=>btn.onclick=()=>{state.activeConversation=btn.dataset.conversation;renderMessages()});$('#go-friends')?.addEventListener('click',()=>activateNav('friends'));$('#message-scroll')?.scrollTo(0,99999);$('#message-form')?.addEventListener('submit',async e=>{e.preventDefault();const text=e.currentTarget.elements.text.value;try{await api('/messages',{method:'POST',body:JSON.stringify({to:state.activeConversation,text})});await renderMessages()}catch(err){toast(err.message)}});}
async function renderNotifications(){activateSilent('notifications');state.notifications=(await api('/notifications')).notifications;setContent(`<div class="page-heading"><h1>Notifications</h1><button class="text-button" id="mark-read">Mark all read</button></div><section class="card">${state.notifications.length?state.notifications.map(n=>`<div class="notice-item ${n.read?'':'unread'}"><div class="notice-icon">${n.type==='message'?uiIcon('message'):n.type==='friend'?uiIcon('users'):n.type==='reaction'?uiIcon('heart'):uiIcon('bell')}</div><div><p>${esc(n.text)}</p><small>${timeAgo(n.createdAt)}</small></div></div>`).join(''):`<div class="empty-state"><div class="empty-icon">${uiIcon('bell')}</div><h3>All quiet for now</h3><p>Your notifications will show up here.</p></div>`}</section>`);$('#mark-read').onclick=async()=>{await api('/notifications/read',{method:'POST',body:'{}'});toast('Notifications marked as read.');renderNotifications();updateNotificationDot()};}
async function updateNotificationDot(){try{const n=(await api('/notifications')).notifications;$('#notification-dot').classList.toggle('hidden',!n.some(x=>!x.read));}catch{}}
async function renderSearch(q){activateSilent('search');state.searchQuery=q;history.replaceState({view:'search'},'',`/#/search?q=${encodeURIComponent(q)}`);const data=await api(`/search?q=${encodeURIComponent(q)}`);setContent(`<div class="page-heading"><h1>Search results</h1></div><section class="card"><h3>People</h3>${data.users.length?`<div class="suggested-list">${data.users.map(p=>`<div class="person-row"><img class="avatar" src="${avatar(p)}" alt=""><div class="person-meta"><strong>${esc(p.name)}</strong><small>@${esc(p.username)}</small></div><button class="mini-btn" data-profile="${esc(p.id)}">View</button></div>`).join('')}</div>`:'<p class="muted">No matching people.</p>'}</section><section class="card"><h3>Posts</h3>${data.posts.length?data.posts.map(postCard).join(''):'<p class="muted">No matching posts.</p>'}</section><section class="card"><h3>Groups</h3>${data.groups.length?data.groups.map(g=>`<div class="group-row"><div class="group-icon">${uiIcon('users')}</div><div><strong>${esc(g.name)}</strong><small>${esc(g.description)}</small></div></div>`).join(''):'<p class="muted">No matching groups.</p>'}</section>`);bindFeed();document.querySelectorAll('[data-profile]').forEach(el=>el.addEventListener('click',()=>openProfile(el.dataset.profile)));}
async function renderView(){try{if(state.view==='feed'){await loadPeople();await loadFeed();await renderFeed()}else if(state.view==='friends')await renderFriends();else if(state.view==='groups')await renderGroups();else if(state.view==='messages')await renderMessages();else if(state.view==='notifications')await renderNotifications();else if(state.view==='profile'&&state.profile)renderProfile(state.profile);else if(state.view==='feature:events')await renderEvents();else if(state.view==='search'&&state.searchQuery)await renderSearch(state.searchQuery);else if(state.view.startsWith('feature:'))renderFeaturePage(state.view.slice(8));else setContent('<section class="card empty-state"><h3>Page not found</h3><p>Choose a section from the navigation to continue.</p><button class="primary" id="go-home">Go to Home</button></section>');$('#go-home')?.addEventListener('click',()=>activateNav('feed'));}catch(e){setContent(`<section class="card empty-state"><h3>Could not load this page</h3><p>${esc(e.message)}</p><button class="primary" id="retry-view">Try again</button></section>`);$('#retry-view').onclick=renderView;}}
function bindNavigation(){
 document.querySelectorAll('[data-view]').forEach(el=>el.addEventListener('click',()=>{closeHeaderMenus();activateNav(el.dataset.view)}));
 document.querySelectorAll('[data-feature]').forEach(el=>el.addEventListener('click',()=>{closeHeaderMenus();activateNav('feature:'+el.dataset.feature)}));
 $('#home-brand').onclick=()=>activateNav('feed');
 $('#rail-profile').onclick=()=>openProfile(state.user.id);
 $('#rail-notifications').onclick=()=>activateNav('notifications');
 $('#notifications-btn').onclick=()=>{closeHeaderMenus();activateNav('notifications')};
 $('#messenger-btn').onclick=()=>{closeHeaderMenus();activateNav('messages')};
 $('#tikora-menu-btn').onclick=()=>toggleHeaderMenu('tikora-menu-panel','tikora-menu-btn');
 $('#profile-menu').onclick=()=>toggleHeaderMenu('account-menu-panel','profile-menu');
 $('#account-view-profile').onclick=()=>{closeHeaderMenus();openProfile(state.user.id)};
 $('#account-logout').onclick=()=>logoutCurrentUser();
 $('#see-people').onclick=()=>activateNav('friends');
 $('#see-groups').onclick=()=>activateNav('groups');
 document.addEventListener('click',e=>{if(!e.target.closest('.header-menu-wrap'))closeHeaderMenus()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeHeaderMenus()});
 $('#search-form').addEventListener('submit',async e=>{e.preventDefault();const q=$('#search-input').value.trim();if(q)try{await renderSearch(q)}catch(err){toast(err.message)}});
 $('#logout-btn').onclick=()=>logoutCurrentUser();
}
function toggleHeaderMenu(panelId,buttonId){
 const panel=$('#'+panelId),button=$('#'+buttonId),willOpen=panel.classList.contains('hidden');
 closeHeaderMenus();
 if(willOpen){panel.classList.remove('hidden');button.setAttribute('aria-expanded','true')}
}
function closeHeaderMenus(){
 [['tikora-menu-panel','tikora-menu-btn'],['account-menu-panel','profile-menu']].forEach(([panelId,buttonId])=>{$('#'+panelId)?.classList.add('hidden');$('#'+buttonId)?.setAttribute('aria-expanded','false')});
}
async function logoutCurrentUser(){try{await api('/auth/logout',{method:'POST',body:'{}'})}catch(err){toast(err.message)}finally{state.user=null;showAuth()}}
async function renderSidebar(){renderFeatureNavigation();try{await loadPeople();await loadGroups();const suggestions=state.people.filter(p=>p.friendship!=='accepted').slice(0,4);$('#suggested-people').innerHTML=suggestions.length?suggestions.map(p=>`<div class="person-row"><img class="avatar" src="${avatar(p)}" alt=""><div class="person-meta"><strong>${esc(p.name)}</strong><small>Suggested for you</small></div><button class="mini-btn" data-sidebar-add="${esc(p.id)}">Add</button></div>`).join(''):'<small style="color:var(--muted)">No new suggestions.</small>';$('#suggested-groups').innerHTML=state.groups.slice(0,3).map(g=>`<div class="group-row"><div class="group-icon">◉</div><div class="person-meta"><strong>${esc(g.name)}</strong><small>${g.members.length} members</small></div></div>`).join('')||'<small style="color:var(--muted)">No groups yet.</small>';$('#shortcut-groups').innerHTML=state.groups.filter(g=>g.isMember).slice(0,3).map(g=>`<button class="rail-link" data-shortcut-group="${esc(g.id)}">${uiIcon('users')}${esc(g.name)}</button>`).join('');document.querySelectorAll('[data-sidebar-add]').forEach(btn=>btn.onclick=async()=>{try{await api(`/friends/${btn.dataset.sidebarAdd}/request`,{method:'POST',body:'{}'});toast('Friend request sent.');renderSidebar()}catch(e){toast(e.message)}});$('#shortcut-groups').querySelectorAll('button').forEach(b=>b.onclick=()=>activateNav('groups'));}catch{}}
$('#login-form').addEventListener('submit',async e=>{e.preventDefault();const error=$('#login-error');error.textContent='';try{const data=await api('/auth/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});state.user=data.user;showApp();bindNavigation();await renderSidebar();await updateNotificationDot();activateNav('feed')}catch(err){error.textContent=err.message}});
$('#register-form').addEventListener('submit',async e=>{e.preventDefault();const error=$('#register-error');error.textContent='';try{const data=await api('/auth/register',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))});if(data.confirmationRequired){error.textContent=data.message||'Check your email to complete registration, then log in.';return;}if(!data.user)throw new Error('Your account was created, but no active session was returned. Please log in.');state.user=data.user;showApp();bindNavigation();await renderSidebar();activateNav('feed');toast('Welcome to TIKORA!')}catch(err){error.textContent=err.message}});
async function restoreRoute(){
  const raw=location.hash.replace(/^#\/?/,'');
  if(!raw)return activateNav('feed',{navigate:false});
  const [path,query='']=raw.split('?');const params=new URLSearchParams(query);
  if(path.startsWith('feature/'))return activateNav('feature:'+path.slice(8),{navigate:false});
  if(['feed','friends','groups','messages','notifications'].includes(path))return activateNav(path,{navigate:false});
  if(path.startsWith('profile/'))return openProfile(decodeURIComponent(path.slice(8)));
  if(path==='search'&&params.get('q'))return renderSearch(params.get('q'));
  return activateNav('feed',{navigate:false});
}
async function restoreSession(){
  const status=$('#session-status'),card=$('.auth-card'),brand=$('.auth-brand');
  // Session restoration is silent: never place a warning or recovery banner
  // above the normal login and registration experience.
  status?.classList.add('hidden');
  try{
    const me=await api('/auth/me');
    if(me.user){
      state.user=me.user;
      showApp();bindNavigation();await renderSidebar();await updateNotificationDot();await restoreRoute();
      return;
    }
  }catch(error){
    // A failed session check must not interrupt normal sign-in.
  }
  $('#app').classList.add('hidden');
  $('#auth-screen').classList.remove('hidden');
  card?.classList.remove('hidden');
  brand?.classList.remove('hidden');
  status?.classList.add('hidden');
  showAuth();
}
window.addEventListener('popstate',()=>{if(state.user)restoreRoute()});
window.addEventListener('hashchange',()=>{if(state.user)restoreRoute()});
restoreSession();
