import { admin, db, storage } from 'hatchable';
import crypto from 'node:crypto';

export const access = 'admin';
export const methods = ['POST'];

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_COVER_BYTES = 5 * 1024 * 1024;
const clean = (v, n=240) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0,n);
function guessGenre(text) {
  const s=text.toLowerCase();
  if(/hip.?hop|rap|drill|trap/.test(s)) return 'Rap / Hip-hop';
  if(/lo.?fi|chill|study/.test(s)) return 'Lo-fi';
  if(/edm|electro|dance|house/.test(s)) return 'EDM / Dance';
  if(/rock|metal|guitar/.test(s)) return 'Rock';
  if(/ambient|cinematic|orchestral|piano/.test(s)) return 'Cinematic / Ambient';
  if(/pop/.test(s)) return 'Pop';
  if(/bangla|বাংলা/.test(s)) return 'Bangla';
  if(/hindi|bollywood/.test(s)) return 'Hindi';
  return 'Other';
}
function guessMood(text) {
  const s=text.toLowerCase();
  if(/sad|emotional|heartbreak|cry/.test(s)) return 'Sad';
  if(/chill|lo.?fi|relax|calm/.test(s)) return 'Chill';
  if(/dark|horror|evil/.test(s)) return 'Dark';
  if(/epic|cinematic|battle/.test(s)) return 'Epic';
  if(/happy|joy|fun/.test(s)) return 'Happy';
  if(/energetic|gaming|workout|dance|hype|rap|hip.?hop/.test(s)) return 'Energetic';
  return 'Other';
}
function coverType(buffer) {
  if(buffer.length>=3&&buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff) return {ext:'jpg',mime:'image/jpeg'};
  if(buffer.length>=8&&buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return {ext:'png',mime:'image/png'};
  if(buffer.length>=12&&buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP') return {ext:'webp',mime:'image/webp'};
  return null;
}
export default async function(req,res) {
  try {
    if (!(await admin.require(req,res))) return;
    const files=(req.files||[]).filter(f=>f.field==='files' && f.buffer);
    if(!files.length) return res.status(400).json({error:'Choose MP3 files first.'});
    if(files.length>30) return res.status(400).json({error:'Upload up to 30 songs per batch.'});
    const coverFile=(req.files||[]).find(f=>f.field==='cover'&&f.buffer);
    let coverKey=null;
    if(coverFile) {
      if(coverFile.buffer.length>MAX_COVER_BYTES) return res.status(413).json({error:'Cover image is too large. Maximum is 5 MB.'});
      const type=coverType(coverFile.buffer);
      if(!type) return res.status(415).json({error:'Cover must be a valid JPG, PNG or WebP image.'});
      coverKey='covers/'+crypto.randomUUID()+'.'+type.ext;
      await storage.put(coverKey,coverFile.buffer,type.mime);
    }
    const results=[];
    for(const file of files) {
      const filename=clean(file.filename || file.name || 'Untitled.mp3',255);
      if(file.buffer.length>MAX_BYTES) { results.push({file:filename,ok:false,error:'Over 8 MB'}); continue; }
      const h=file.buffer.subarray(0,3);
      const valid=(h[0]===0x49&&h[1]===0x44&&h[2]===0x33)||(h[0]===0xff&&(h[1]&0xe0)===0xe0);
      if(!valid) { results.push({file:filename,ok:false,error:'Not a valid MP3'}); continue; }
      let meta={}; try { meta=JSON.parse(req.body?.['metadata['+filename+']'] || '{}'); } catch (e) { meta={}; }
      const base=filename.replace(/\.mp3$/i,'').replace(/[_]+/g,' ').replace(/\s+/g,' ').trim();
      const title=clean(meta.title || base || 'Untitled track',180);
      const artist=clean(meta.artist || '',180);
      const hint=[title,artist,meta.album,filename].join(' ');
      const genre=clean(meta.genre || guessGenre(hint),80);
      const mood=clean(meta.mood || guessMood(hint),80);
      const duration=clean(meta.duration || '',20);
      const youtubeUrl=clean(meta.youtube_url || '',500);
      const sourceUrl=clean(meta.source_url || youtubeUrl,500);
      const coverUrl=clean(meta.cover_url || '',500);
      const duplicate=await db.query('SELECT id FROM tracks WHERE lower(title)=lower($1) AND lower(artist)=lower($2) LIMIT 1',[title,artist]);
      if(duplicate.rows.length) { results.push({file:filename,ok:false,error:'Possible duplicate',id:duplicate.rows[0].id}); continue; }
      const inserted=await db.query(
        "INSERT INTO tracks (title,artist,label,genre,mood,duration,audio_url,audio_key,youtube_url,cover_url,cover_key,license_type,license_url,credit_text,source_url,featured,published) VALUES ($1,$2,'TX GAMING Uploads',$3,$4,$5,NULL,NULL,$6,COALESCE(NULLIF($7,''),'/cover-default.svg'),$8,'Uploader attests distribution rights; not independently verified','','Uploader confirmed rights; verify source terms before publishing',$9,false,true) RETURNING id",
        [title,artist,genre,mood,duration,youtubeUrl,coverUrl,coverKey,sourceUrl]
      );
      const id=inserted.rows[0].id;
      try {
        const key='music/'+id+'/'+crypto.randomUUID()+'.mp3';
        await storage.put(key,file.buffer,'audio/mpeg');
        await db.query('UPDATE tracks SET audio_key=$1,updated_at=NOW() WHERE id=$2',[key,id]);
        results.push({file:filename,ok:true,id,title,artist,genre,mood,duration,cover_applied:!!coverKey,status:'Uploaded'});
      } catch(uploadError) {
        await db.query('DELETE FROM tracks WHERE id=$1',[id]);
        throw uploadError;
      }
    }
    return res.json({ok:true,results,uploaded:results.filter(x=>x.ok).length,failed:results.filter(x=>!x.ok).length,message:'Songs uploaded. Review rights and metadata before publishing.'});
  } catch(err) {
    console.error('Auto song upload failed:',err?.stack||err);
    return res.status(500).json({error:'Auto upload failed. Retry with smaller MP3 files.'});
  }
}