const videoEsc=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
async function loadVideoLibrary(){
 const root=document.querySelector('#videoLibrary');if(!root)return;
 try{
  const r=await fetch('/api/videos');if(!r.ok)throw Error('Unable to load videos');
  const d=await r.json();const videos=d.videos||[];
  root.innerHTML=videos.length?videos.map(v=>'<article class="track"><div class="cover" style="aspect-ratio:16/9;overflow:hidden">'+(v.thumbnail_url?'<img src="'+videoEsc(v.thumbnail_url)+'" alt="'+videoEsc(v.title)+'" loading="lazy">':'<div style="height:100%;display:grid;place-items:center;background:#141b1a;color:#d5ff3f;font-size:34px">▶</div>')+'</div><h3>'+videoEsc(v.title)+'</h3><p class="artist">'+videoEsc(v.description)+'</p><video controls preload="metadata" playsinline style="width:100%;border-radius:10px;background:#050708" src="'+videoEsc(v.url)+'">Your browser does not support MP4 video.</video></article>').join(''):'<div class="empty">No videos published yet. Check back soon.</div>';
 }catch(e){root.innerHTML='<div class="empty">Video library is temporarily unavailable.</div>'}
}
loadVideoLibrary();