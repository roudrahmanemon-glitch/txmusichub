import express from 'express';
import multer from 'multer';
import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const app=express();
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const url=process.env.SUPABASE_URL;
const anon=process.env.SUPABASE_ANON_KEY;
if(!url||!anon) console.warn('SUPABASE_URL and SUPABASE_ANON_KEY must be set in Render environment.');
const supabase=createClient(url||'https://example.supabase.co',anon||'missing',{auth:{persistSession:false,autoRefreshToken:false}});
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:50*1024*1024,files:2}});
app.use(express.json({limit:'1mb'}));
app.use(express.static(path.join(__dirname,'public'),{extensions:['html']}));
app.get('/healthz',(_req,res)=>res.json({ok:true,service:'TX Music Hub'}));
app.get('/api/config',(_req,res)=>res.json({supabaseUrl:url||'',supabaseAnonKey:anon||''}));
const adminLoginAttempts=new Map();
app.post('/api/admin/login',async(req,res)=>{
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim();
 const now=Date.now(),entry=adminLoginAttempts.get(ip)||{count:0,started:now};
 if(now-entry.started>15*60*1000){entry.count=0;entry.started=now;}
 if(entry.count>=8)return res.status(429).json({error:'Too many attempts. Wait 15 minutes and try again.'});
 entry.count++;adminLoginAttempts.set(ip,entry);
 try{
  const code=String(req.body?.code||'');
  if(!code||code.length>100)return res.status(400).json({error:'Enter your admin access code.'});
  const {data,error}=await supabase.rpc('tx_admin_login',{p_code:code});
  if(error)throw error;
  if(!data)return res.status(401).json({error:'Incorrect admin code.'});
  adminLoginAttempts.delete(ip);
  res.json({token:data,expiresIn:43200});
 }catch(e){console.error('Admin code login failed:',e);res.status(500).json({error:'Admin sign-in is temporarily unavailable.'});}
});
app.post('/api/admin/logout',admin,async(req,res)=>{
 try{await req.db.rpc('tx_admin_logout');res.json({ok:true});}
 catch(e){console.error(e);res.status(500).json({error:'Could not close admin session.'});}
});


function mediaUrl(key){if(!key)return null;return supabase.storage.from('tx-music-media').getPublicUrl(key).data.publicUrl;}
function userClient(token){return createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}});}
async function admin(req,res,next){
 const codeSession=String(req.headers['x-tx-admin-session']||'');
 if(codeSession){
  const c=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{'x-tx-admin-session':codeSession}}});
  const {data,error}=await c.rpc('tx_is_admin_session');
  if(error||data!==true)return res.status(401).json({error:'Admin code session expired. Sign in again.'});
  req.db=c;req.user={email:'Admin Code'};return next();
 }
 const h=req.headers.authorization||'',token=h.startsWith('Bearer ')?h.slice(7):'';
 if(!token)return res.status(401).json({error:'Admin sign-in required.'});
 const c=userClient(token);const {data,error}=await c.auth.getUser(token);
 if(error||!data?.user)return res.status(401).json({error:'Session expired. Sign in again.'});
 if(data.user.app_metadata?.role!=='admin')return res.status(403).json({error:'Admin access is not enabled for this account.'});
 req.db=c;req.user=data.user;next();
}
app.get('/api/tracks',async(req,res)=>{
 try{
  const q=String(req.query.q||'').slice(0,100),genre=String(req.query.genre||'').slice(0,60),mood=String(req.query.mood||'').slice(0,60);
  const limit=Math.min(120,Math.max(1,Number.parseInt(req.query.limit||'120',10)||120)),offset=Math.max(0,Number.parseInt(req.query.offset||'0',10)||0);
  let query=supabase.from('tracks').select('*',{count:'exact'}).eq('published',true).order('featured',{ascending:false}).order('created_at',{ascending:false}).range(offset,offset+limit-1);
  if(q)query=query.or('title.ilike.%'+q+'%,artist.ilike.%'+q+'%,mood.ilike.%'+q+'%');
  if(genre)query=query.eq('genre',genre);if(mood)query=query.ilike('mood','%'+mood+'%');
  const {data,error,count}=await query;if(error)throw error;
  const tracks=(data||[]).map(t=>({...t,audio_url:t.audio_key?mediaUrl(t.audio_key):t.audio_url,cover_url:t.cover_key?mediaUrl(t.cover_key):t.cover_url}));
  const [{data:gs},{data:ms}]=await Promise.all([supabase.from('tracks').select('genre').eq('published',true),supabase.from('tracks').select('mood').eq('published',true)]);
  res.set('Cache-Control','public, max-age=60, stale-while-revalidate=300').json({tracks,total:count||0,limit,offset,genres:[...new Set((gs||[]).map(x=>x.genre).filter(Boolean))].sort(),moods:[...new Set((ms||[]).map(x=>x.mood).filter(Boolean))].sort()});
 }catch(e){console.error(e);res.status(500).json({error:'Music library is temporarily unavailable.'});}
});
app.get('/api/videos',async(_req,res)=>{
 try{const {data,error}=await supabase.from('videos').select('*').eq('published',true).order('created_at',{ascending:false}).limit(60);if(error)throw error;res.json({videos:(data||[]).map(v=>({...v,url:mediaUrl(v.storage_key)}))});}
 catch(e){console.error(e);res.status(500).json({error:'Video library unavailable.'});}
});
app.post('/api/monetization-leads',async(req,res)=>{
 try{const b=req.body||{};if(String(b.website||'').trim())return res.json({ok:true});
 const service=String(b.service||''),name=String(b.name||'').trim().slice(0,100),email=String(b.email||'').trim().toLowerCase().slice(0,180),whatsapp=String(b.whatsapp||'').trim().slice(0,40),details=String(b.details||'').trim().slice(0,1500);
 if(!['premium_membership','artist_promotion','sponsored_playlist','affiliate'].includes(service)||name.length<2||!/^\\S+@\\S+\\.\\S+$/.test(email)||details.length<5)return res.status(400).json({error:'Please complete all required fields correctly.'});
 const {data,error}=await supabase.from('monetization_leads').insert({service,name,email,whatsapp,details}).select('id').single();if(error)throw error;res.status(201).json({ok:true,id:data.id,message:'Request received. TX Music Hub will contact you after review.'});
 }catch(e){console.error(e);res.status(500).json({error:'Could not submit your request. Please try again.'});}
});
app.get('/api/admin/tracks',admin,async(req,res)=>{const {data,error,count}=await req.db.from('tracks').select('*',{count:'exact'}).order('created_at',{ascending:false}).limit(1000);if(error)return res.status(500).json({error:error.message});res.json({tracks:(data||[]).map(t=>({...t,audio_url:t.audio_key?mediaUrl(t.audio_key):t.audio_url})),total:count||0});});
app.post('/api/admin/tracks',admin,async(req,res)=>{const b=req.body||{};if(!String(b.title||'').trim())return res.status(400).json({error:'Track title is required.'});const {data,error}=await req.db.from('tracks').insert({title:String(b.title).slice(0,180),artist:String(b.artist||''),label:String(b.label||'TX MUSIC HUB Uploads'),genre:String(b.genre||'Other'),mood:String(b.mood||'Other'),duration:String(b.duration||''),audio_url:b.audio_url||null,youtube_url:b.youtube_url||'',cover_url:b.cover_url||'/cover-default.svg',license_type:String(b.license_type||''),license_url:String(b.license_url||''),credit_text:String(b.credit_text||''),source_url:String(b.source_url||''),featured:!!b.featured,published:!!b.published}).select('id').single();if(error)return res.status(400).json({error:error.message});res.json({ok:true,id:data.id});});
app.put('/api/admin/tracks/:id',admin,async(req,res)=>{const b=req.body||{},patch={title:b.title,artist:b.artist,label:b.label,genre:b.genre,mood:b.mood,duration:b.duration,audio_url:b.audio_url||null,youtube_url:b.youtube_url||'',cover_url:b.cover_url,license_type:b.license_type,license_url:b.license_url,credit_text:b.credit_text,source_url:b.source_url,featured:!!b.featured,published:!!b.published,updated_at:new Date().toISOString()};const {error}=await req.db.from('tracks').update(patch).eq('id',req.params.id);if(error)return res.status(400).json({error:error.message});res.json({ok:true});});
app.delete('/api/admin/tracks/:id',admin,async(req,res)=>{const {error}=await req.db.from('tracks').delete().eq('id',req.params.id);if(error)return res.status(400).json({error:error.message});res.json({ok:true});});
app.post('/api/admin/upload-audio',admin,upload.single('file'),async(req,res)=>{try{const f=req.file,id=Number(req.body.track_id);if(!f||!Number.isSafeInteger(id))return res.status(400).json({error:'Choose an MP3 and track.'});const b=f.buffer,mp3=(b.subarray(0,3).toString()==='ID3')||(b[0]===255&&(b[1]&224)===224);if(!mp3)return res.status(415).json({error:'File is not a valid MP3.'});const key='music/'+id+'/'+crypto.randomUUID()+'.mp3';const {error:up}=await req.db.storage.from('tx-music-media').upload(key,b,{contentType:'audio/mpeg',upsert:false});if(up)throw up;const {error}=await req.db.from('tracks').update({audio_key:key,audio_url:null,updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;res.json({ok:true,key});}catch(e){console.error(e);res.status(500).json({error:'MP3 upload failed.'});}});
app.get('/api/admin/monetization-leads',admin,async(req,res)=>{const {data,error}=await req.db.from('monetization_leads').select('*').order('created_at',{ascending:false}).limit(300);if(error)return res.status(500).json({error:error.message});res.json({leads:data||[],total:(data||[]).length});});
app.put('/api/admin/monetization-leads',admin,async(req,res)=>{const b=req.body||{};if(!['new','contacted','approved','rejected','completed'].includes(b.status))return res.status(400).json({error:'Invalid status.'});const {error}=await req.db.from('monetization_leads').update({status:b.status,admin_note:String(b.admin_note||'').slice(0,1000),updated_at:new Date().toISOString()}).eq('id',b.id);if(error)return res.status(400).json({error:error.message});res.json({ok:true});});
app.get('/login',(_req,res)=>res.sendFile(path.join(__dirname,'public','login.html')));
app.get('/admin/monetization.html',(_req,res)=>res.sendFile(path.join(__dirname,'public','monetization-admin.html')));
app.get('/admin',(_req,res)=>res.redirect('/admin.html'));
app.get('/{*splat}',(req,res,next)=>{if(req.path.startsWith('/api/'))return res.status(404).json({error:'API route not found'});res.sendFile(path.join(__dirname,'public','index.html'),e=>e&&next(e));});
const port=Number(process.env.PORT||10000);app.listen(port,'0.0.0.0',()=>console.log('TX Music Hub listening on '+port));
