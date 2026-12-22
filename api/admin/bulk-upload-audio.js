import { admin, db, storage } from 'hatchable';
import crypto from 'node:crypto';
export const access = 'admin';
export const methods = ['POST'];
export default async function(req,res){
  try {
    if(!(await admin.require(req,res))) return;
    const files=(req.files||[]).filter(f=>f.field==='files'&&f.buffer);
    if(!files.length) return res.status(400).json({error:'Select MP3 files first.'});
    if(files.length>1000) return res.status(400).json({error:'Maximum 1000 MP3 files per batch.'});
    const license=String(req.body?.license_type||'').trim();
    const licenseUrl=String(req.body?.license_url||'').trim();
    const sourceUrl=String(req.body?.source_url||'').trim();
    const credit=String(req.body?.credit_text||'').trim();
    const artistDefault=String(req.body?.artist||'').trim();
    if(!license||!/^https:\/\//i.test(licenseUrl)||!/^https:\/\//i.test(sourceUrl))
      return res.status(400).json({error:'License type, HTTPS license URL and HTTPS source URL are required.'});
    if(req.body?.rights_confirmed!=='yes')
      return res.status(400).json({error:'Confirm that you have permission to store and distribute every selected MP3.'});
    let uploaded=0,skipped=0,failed=0;
    const details=[];
    for(const file of files){
      const original=String(file.filename||file.originalname||file.name||'').replace(/\\.(mp3)$/i,'').trim();
      const title=original.replace(/[_-]+/g,' ').replace(/\s+/g,' ').slice(0,180)||'Untitled track';
      if(file.buffer.length>8*1024*1024){failed++;details.push({file:original,error:'Over 8 MB'});continue;}
      const h=file.buffer.subarray(0,3);
      const valid=(h[0]===0x49&&h[1]===0x44&&h[2]===0x33)||(h[0]===0xff&&(h[1]&0xe0)===0xe0);
      if(!valid){failed++;details.push({file:original,error:'Not a valid MP3'});continue;}
      const dupe=await db.query('SELECT id FROM tracks WHERE lower(title)=lower($1) AND lower(artist)=lower($2) LIMIT 1',[title,artistDefault]);
      if(dupe.rows.length){skipped++;details.push({file:original,status:'Duplicate'});continue;}
      const idRow=await db.query('INSERT INTO tracks (title,artist,label,genre,mood,duration,audio_url,audio_key,cover_url,license_type,license_url,credit_text,source_url,featured,published) VALUES ($1,$2,$3,$4,$5,$6,NULL,NULL,$7,$8,$9,$10,$11,false,false) RETURNING id',[title,artistDefault,'TX GAMING Uploads','Other','Other','','',license,licenseUrl,credit,sourceUrl]);
      const id=idRow.rows[0].id;
      const key='music/'+id+'/'+crypto.randomUUID()+'.mp3';
      await storage.put(key,file.buffer,'audio/mpeg');
      await db.query('UPDATE tracks SET audio_key=$1,updated_at=NOW() WHERE id=$2',[key,id]);
      uploaded++;details.push({file:original,id,status:'Draft uploaded'});
    }
    return res.json({ok:true,uploaded,skipped,failed,details,message:'MP3s stored in TX GAMING storage as unpublished drafts. Review each license before publishing.'});
  } catch(err) {
    console.error('Bulk MP3 upload failed:',err?.stack||err);
    return res.status(500).json({error:'Bulk upload failed. Retry smaller batches of MP3 files.'});
  }
}