(()=> {
 const $=s=>document.querySelector(s);
 const input=$('#auto_song_files'),coverInput=$('#auto_song_cover'),button=$('#auto_song_upload'),status=$('#auto_song_status'),list=$('#auto_song_results');
 if(!input||!button)return;
 const clean=s=>String(s||'').replace(/\.mp3$/i,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim();
 function readText(view,enc){const bytes=[];for(let i=0;i<view.length;i++)bytes.push(view.getUint8(i));try{return new TextDecoder(enc||'utf-8').decode(new Uint8Array(bytes)).replace(/\0/g,'').trim()}catch{return ''}}
 function id3(file){return new Promise(resolve=>{
   const reader=new FileReader();
   reader.onload=()=>{try{
     const v=new DataView(reader.result);if(v.byteLength<10||String.fromCharCode(v.getUint8(0),v.getUint8(1),v.getUint8(2))!=='ID3')return resolve({});
     const size=(v.getUint8(6)<<21)|(v.getUint8(7)<<14)|(v.getUint8(8)<<7)|v.getUint8(9);let p=10,end=Math.min(v.byteLength,10+size),out={};
     while(p+10<end){const id=String.fromCharCode(v.getUint8(p),v.getUint8(p+1),v.getUint8(p+2),v.getUint8(p+3));let n=(v.getUint8(p+4)<<24)|(v.getUint8(p+5)<<16)|(v.getUint8(p+6)<<8)|v.getUint8(p+7);if(!id.trim()||n<=0||p+10+n>end)break;
       if(['TIT2','TPE1','TALB','TCON'].includes(id)){const enc=v.getUint8(p+10)===1?'utf-16':v.getUint8(p+10)===2?'utf-16be':'utf-8';const val=readText(new DataView(reader.result,p+11,Math.max(0,n-1)),enc);out[{TIT2:'title',TPE1:'artist',TALB:'album',TCON:'genre'}[id]]=val;}
       p+=10+n;
     } resolve(out);
   }catch{resolve({})}};
   reader.onerror=()=>resolve({});reader.readAsArrayBuffer(file.slice(0,256*1024));
 });}
 function duration(file){return new Promise(resolve=>{const a=new Audio(),u=URL.createObjectURL(file);let settled=false;const finish=v=>{if(settled)return;settled=true;clearTimeout(timer);a.removeAttribute('src');a.load();URL.revokeObjectURL(u);resolve(v)};const timer=setTimeout(()=>finish(''),5000);a.preload='metadata';a.onloadedmetadata=()=>{const d=Math.floor(a.duration||0);finish(d?Math.floor(d/60)+':'+String(d%60).padStart(2,'0'):'')};a.onerror=()=>finish('');a.src=u;});}
 function guessGenre(s){s=s.toLowerCase();if(/hip.?hop|rap|drill|trap/.test(s))return 'Rap / Hip-hop';if(/lo.?fi|chill|study/.test(s))return 'Lo-fi';if(/edm|electro|dance|house/.test(s))return 'EDM / Dance';if(/rock|metal/.test(s))return 'Rock';if(/ambient|cinematic|orchestral|piano/.test(s))return 'Cinematic / Ambient';if(/pop/.test(s))return 'Pop';if(/bangla|বাংলা/.test(s))return 'Bangla';if(/hindi|bollywood/.test(s))return 'Hindi';return 'Other';}
 function guessMood(s){s=s.toLowerCase();if(/sad|emotional|heartbreak/.test(s))return 'Sad';if(/chill|lo.?fi|relax|calm/.test(s))return 'Chill';if(/dark|horror|evil/.test(s))return 'Dark';if(/epic|cinematic|battle/.test(s))return 'Epic';if(/happy|joy/.test(s))return 'Happy';if(/energetic|gaming|workout|dance|hype|rap|hip.?hop/.test(s))return 'Energetic';return 'Other';}
 button.onclick=async()=>{
   const files=[...input.files||[]],cover=coverInput?.files?.[0];
   if(!files.length){status.textContent='প্রথমে MP3 গান নির্বাচন করো।';return;}
   if(files.length>30){status.textContent='একবারে সর্বোচ্চ ৩০টি গান আপলোড করা যাবে।';return;}
   if(cover&&cover.size>5*1024*1024){status.textContent='Cover image সর্বোচ্চ 5 MB হতে পারবে।';return;}
   if(cover&&!/^image\/(jpeg|png|webp)$/i.test(cover.type)){status.textContent='Cover image হিসেবে JPG, PNG বা WebP নির্বাচন করো।';return;}
   if(!$('#auto_song_rights').checked){status.textContent='গান আপলোড/বিতরণের অনুমতি আছে—এটি নিশ্চিত করো।';return;}
   button.disabled=true;list.innerHTML='';const fd=new FormData();
   try{
     for(let i=0;i<files.length;i++){
       const f=files[i];status.textContent='Metadata scan: '+(i+1)+' / '+files.length+' — '+f.name;
       const tags=await Promise.race([id3(f),new Promise(resolve=>setTimeout(()=>resolve({}),5000))]);
       const dur=await duration(f),fallback=clean(f.name);
       const meta={title:tags.title||fallback,artist:tags.artist||'',album:tags.album||'',genre:tags.genre||guessGenre(fallback),mood:guessMood([fallback,tags.genre].join(' ')),duration:dur,youtube_url:$('#auto_song_youtube')?.value.trim()||'',source_url:$('#auto_song_source')?.value.trim()||'',cover_url:$('#auto_song_cover_url')?.value.trim()||''};
       fd.append('files',f,f.name);fd.append('metadata['+f.name+']',JSON.stringify(meta));
     }
     if(cover)fd.append('cover',cover,cover.name);
     status.textContent='Uploading '+files.length+' song(s)'+(cover?' with selected cover art':'')+'…';
     const r=await fetch('/api/admin/auto-upload',{method:'POST',body:fd,redirect:'manual'});
     if(r.status===401||r.status===403||r.type==='opaqueredirect')throw Error('Admin login required');
     const d=await r.json();if(!r.ok)throw Error(d.error||'Upload failed');
     for(const x of d.results||[]){const row=document.createElement('p');row.textContent=x.ok?'✓ '+x.title+' — '+(x.artist||'Artist unknown')+' · '+x.genre+' · '+(x.duration||'Duration unknown')+' · '+(x.cover_applied?'Cover added':'Default cover'): '✕ '+x.file+' — '+x.error;list.appendChild(row);}
     status.textContent='সম্পন্ন: '+(d.uploaded||0)+'টি গান আপলোড, '+(d.failed||0)+'টি সমস্যা। Admin তালিকা Refresh করো; license যাচাই করে Publish করো।';
     input.value='';if(coverInput)coverInput.value='';
   }catch(e){status.textContent=e.message||'Upload failed';}
   finally{button.disabled=false;}
 };
})();