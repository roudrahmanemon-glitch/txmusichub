import { admin, db } from 'hatchable';
export const access = 'admin';
export const methods = ['POST'];
export default async function(req,res){
  const ok=await admin.require(req,res); if(!ok)return;
  const rows=Array.isArray(req.body?.tracks)?req.body.tracks:[];
  if(!rows.length||rows.length>200)return res.status(400).json({error:'Send between 1 and 200 tracks per batch.'});
  let imported=0, skipped=0;
  for(const b of rows){
    const title=String(b.title||'').trim(), artist=String(b.artist||'').trim();
    if(!title){skipped++;continue;}
    const audio=String(b.audio_url||'').trim();
    if(audio&&!/^https:\/\//i.test(audio)){skipped++;continue;}
    const exists=await db.query('SELECT id FROM tracks WHERE lower(title)=lower($1) AND lower(artist)=lower($2) LIMIT 1',[title,artist]);
    if(exists.rows.length){skipped++;continue;}
    const keys=['title','artist','label','genre','mood','duration','audio_url','cover_url','license_type','license_url','credit_text','source_url'];
    const v=keys.map(k=>k==='audio_url'?(audio||null):String(b[k]??'').slice(0,5000));
    await db.query('INSERT INTO tracks (title,artist,label,genre,mood,duration,audio_url,cover_url,license_type,license_url,credit_text,source_url,featured,published) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)',[...v,!!b.featured,!!b.published&&!!audio]);
    imported++;
  }
  res.json({ok:true,imported,skipped});
}