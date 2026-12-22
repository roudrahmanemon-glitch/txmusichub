(()=>{'use strict';
const $=s=>document.querySelector(s);
const navItems=[['⌂','Home','#discoveryFeed'],['⌕','Explore','#browse'],['▤','Your Library','#offline-music'],['♡','Favorites','#offline-music'],['◷','Recently played','#browse'],['♬','Licensing','#how']];
function setup(){
 if(document.querySelector('.tx-sidebar'))return;
 const sidebar=document.createElement('aside');sidebar.className='tx-sidebar';
 sidebar.innerHTML='<div class="tx-side-label">YOUR MUSIC</div>'+navItems.map((x,i)=>'<a class="'+(!i?'active':'')+'" href="'+x[2]+'"><span class="tx-side-icon">'+x[0]+'</span>'+x[1]+'</a>').join('')+'<div class="tx-side-label">CREATOR TOOLS</div><a href="/admin.html"><span class="tx-side-icon">⚙</span>Admin Panel</a>';
 document.body.append(sidebar);
 const tabs=document.createElement('nav');tabs.className='tx-mobile-tabs';tabs.innerHTML=navItems.slice(0,4).map(x=>'<a href="'+x[2]+'"><i>'+x[0]+'</i>'+x[1]+'</a>').join('');document.body.append(tabs);
 const player=$('#miniPlayer');if(player&&!$('#txExpandPlayer')){const b=document.createElement('button');b.id='txExpandPlayer';b.className='tx-player-expand';b.type='button';b.textContent='⤢ Full player';player.querySelector('.player-extras')?.prepend(b)}
 const full=document.createElement('section');full.className='tx-full-player';full.id='txFullPlayer';full.innerHTML='<div class="tx-fp-top"><button id="txCloseFull">⌄ Minimize</button><b>TX MUSIC HUB · NOW PLAYING</b><span>♪</span></div><div class="tx-fp-layout"><img class="tx-fp-art" id="txFpArt" alt="Album cover"><div><div class="tx-fp-kicker">NOW PLAYING</div><h1 class="tx-fp-title" id="txFpTitle">Choose a song</h1><div class="tx-fp-artist" id="txFpArtist">TX Music Hub</div><div class="tx-fp-tabs"><button class="tx-fp-tab active" data-tab="queue">Up Next</button><button class="tx-fp-tab" data-tab="lyrics">Lyrics</button><button class="tx-fp-tab" data-tab="related">Related</button></div><div class="tx-fp-panel" id="txFpPanel"></div></div></div><div class="tx-fp-bottom"><div class="tx-fp-controls"><button id="txFpPrev" aria-label="Previous">|◀</button><button id="txFpToggle" class="tx-fp-main" aria-label="Play">▶</button><button id="txFpNext" aria-label="Next">▶|</button></div><div class="tx-fp-seek"><span id="txFpCurrent">0:00</span><input id="txFpSeek" type="range" min="0" max="1000" value="0"><span id="txFpDuration">0:00</span></div></div>';
 document.body.append(full);
 document.querySelectorAll('.tx-sidebar a').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.tx-sidebar a').forEach(n=>n.classList.remove('active'));a.classList.add('active')}));
 document.addEventListener('click',e=>{
  if(e.target.closest('#txExpandPlayer'))openFull();
  if(e.target.closest('#txCloseFull'))full.classList.remove('open');
  const tab=e.target.closest('[data-tab]');if(tab){document.querySelectorAll('.tx-fp-tab').forEach(x=>x.classList.toggle('active',x===tab));renderPanel(tab.dataset.tab)}
  if(e.target.closest('#txFpPrev'))window.playAdjacent?.(-1);
  if(e.target.closest('#txFpNext'))window.playAdjacent?.(1);
  if(e.target.closest('#txFpToggle'))toggleAudio();
  const q=e.target.closest('.tx-queue-row');if(q){const id=Number(q.dataset.id);window.playTrack?.(id);setTimeout(sync,100)}
 });
 $('#txFpSeek').addEventListener('input',e=>{const a=$('#globalAudio');if(Number.isFinite(a.duration))a.currentTime=Number(e.target.value)/1000*a.duration});
 $('#globalAudio').addEventListener('timeupdate',syncProgress);
 ['play','pause','loadedmetadata','ended'].forEach(ev=>$('#globalAudio').addEventListener(ev,()=>{sync();syncProgress()}));
 sync();renderPanel('queue');
}
function tracks(){try{return (typeof all!=='undefined'?all:[]).filter(t=>t.audio_url)}catch(e){return []}}
function active(){try{return tracks().find(t=>String(t.id)===String(currentTrackId))||null}catch(e){return null}}
function openFull(){$('#txFullPlayer').classList.add('open');sync();renderPanel(document.querySelector('.tx-fp-tab.active')?.dataset.tab||'queue')}
function sync(){const t=active();if(!t)return;$('#txFpArt').src=t.cover_url||$('#playerCover').src;$('#txFpTitle').textContent=t.title||'Untitled';$('#txFpArtist').textContent=t.artist||'Unknown artist';$('#txFpToggle').textContent=$('#globalAudio').paused?'▶':'Ⅱ';}
function fmt(n){if(!Number.isFinite(n))return'0:00';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function syncProgress(){const a=$('#globalAudio');if(!a)return;$('#txFpCurrent').textContent=fmt(a.currentTime);$('#txFpDuration').textContent=fmt(a.duration);if(Number.isFinite(a.duration))$('#txFpSeek').value=String(a.currentTime/a.duration*1000)}
function toggleAudio(){const a=$('#globalAudio');if(!a.src){const t=tracks()[0];if(t)window.playTrack?.(t.id);return}if(a.paused)a.play().catch(()=>{});else a.pause();sync()}
function renderPanel(tab){
 const panel=$('#txFpPanel');if(!panel)return;const t=active();
 if(tab==='lyrics'){panel.innerHTML='<h3>Lyrics</h3><p>Lyrics are not available for this track in the TX Music Hub library. Open the official source to view artist-provided lyrics where available.</p>';return}
 if(tab==='related'){const rel=tracks().filter(x=>!t||String(x.id)!==String(t.id)).slice(0,12);panel.innerHTML='<h3>More music to discover</h3>'+rel.map(x=>'<div class="tx-queue-row" data-id="'+Number(x.id)+'"><img src="'+safe(x.cover_url||'')+'" alt=""><span><b>'+safe(x.title)+'</b><small>'+safe(x.artist||'Unknown artist')+'</small></span></div>').join('')||'<p>No related tracks are loaded yet.</p>';return}
 const list=tracks(),i=list.findIndex(x=>t&&String(x.id)===String(t.id)),queue=(i>=0?list.slice(i+1):list).slice(0,20);
 panel.innerHTML='<h3>Up Next · '+queue.length+' tracks</h3>'+queue.map(x=>'<div class="tx-queue-row" data-id="'+Number(x.id)+'"><img src="'+safe(x.cover_url||'')+'" alt=""><span><b>'+safe(x.title)+'</b><small>'+safe(x.artist||'Unknown artist')+'</small></span></div>').join('')||'<p>You are at the end of the loaded queue. Load more tracks from Explore.</p>';
}
function safe(v){return String(v||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();