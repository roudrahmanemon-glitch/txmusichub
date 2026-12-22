import { admin, db } from 'hatchable';
export const access = 'admin';
export const methods = ['PUT','DELETE'];
export default async function(req,res){
  const ok=await admin.require(req,res); if(!ok)return;
  const id=Number(req.params.id);
  if(!Number.isSafeInteger(id)||id<1)return res.status(400).json({error:'Invalid track id'});
  if(req.method==='DELETE'){await db.query('DELETE FROM tracks WHERE id=$1',[id]);return res.json({ok:true});}
  const b=req.body||{};
  const title=String(b.title||'').trim();
  if(!title)return res.status(400).json({error:'Track title is required.'});
  const current=await db.query('SELECT audio_key FROM tracks WHERE id=$1',[id]);
  if(!current.rows.length)return res.status(404).json({error:'Track not found.'});
  const audio=String(b.audio_url||'').trim(),youtube=String(b.youtube_url||'').trim();
  if(audio&&!/^https:\/\//i.test(audio))return res.status(400).json({error:'Audio URL must start with https://'});
  if(youtube&&!/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(youtube))return res.status(400).json({error:'Use an official YouTube video URL.'});
  if(!!b.published&&!audio&&!current.rows[0].audio_key&&!youtube)return res.status(400).json({error:'Add an MP3 or official YouTube URL before publishing this track.'});
  const fields=['title','artist','label','genre','mood','duration','audio_url','cover_url','license_type','license_url','credit_text','source_url'];
  const vals=fields.map(k=>k==='audio_url'?(audio||null):String(b[k]??'').slice(0,5000));
  const {rowCount}=await db.query('UPDATE tracks SET title=$1,artist=$2,label=$3,genre=$4,mood=$5,duration=$6,audio_url=$7,cover_url=$8,license_type=$9,license_url=$10,credit_text=$11,source_url=$12,featured=$13,published=$14,youtube_url=$15,updated_at=NOW() WHERE id=$16',[...vals,!!b.featured,!!b.published,youtube,id]);
  return res.json({ok:true,updated:rowCount});
}