import { admin, db, storage } from 'hatchable';
import crypto from 'node:crypto';
export const access = 'admin';
export const methods = ['POST'];
export default async function(req,res){
  try {
    if(!(await admin.require(req,res))) return;
    const file=(req.files||[]).find(f=>f.field==='file');
    const trackId=Number(req.body?.track_id);
    if(!Number.isSafeInteger(trackId)||trackId<1) return res.status(400).json({error:'First click Edit on the song you want to update, then upload.'});
    if(!file||!file.buffer) return res.status(400).json({error:'MP3 was not received. Choose the file again and retry.'});
    if(file.buffer.length>8*1024*1024) return res.status(413).json({error:'MP3 is too large. Maximum is 8 MB.'});
    const head=file.buffer.subarray(0,3);
    const isMp3=(head[0]===0x49&&head[1]===0x44&&head[2]===0x33)||(head[0]===0xff&&(head[1]&0xe0)===0xe0);
    if(!isMp3) return res.status(415).json({error:'This file is not recognized as an MP3.'});
    const found=await db.query('SELECT id FROM tracks WHERE id=$1',[trackId]);
    if(!found.rows.length) return res.status(404).json({error:'Selected song was not found. Refresh the Admin page and select it again.'});
    const key='music/'+trackId+'/'+crypto.randomUUID()+'.mp3';
    await storage.put(key,file.buffer,'audio/mpeg');
    await db.query('UPDATE tracks SET audio_key=$1,audio_url=NULL,updated_at=NOW() WHERE id=$2',[key,trackId]);
    return res.json({ok:true,message:'MP3 uploaded successfully. Now click Save and turn on Published.',key});
  } catch(err) {
    console.error('MP3 upload failed:',err?.stack||err);
    return res.status(500).json({error:'Upload failed on the server. Please retry with an MP3 under 8 MB. If it happens again, share this message with support.'});
  }
}