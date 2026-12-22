import { db, storage } from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function(req,res){
 const q=String(req.query.q||'').slice(0,100),genre=String(req.query.genre||'').slice(0,60),mood=String(req.query.mood||'').slice(0,60);
 const limit=Math.min(120,Math.max(1,Number.parseInt(req.query.limit||'120',10)||120));
 const offset=Math.max(0,Number.parseInt(req.query.offset||'0',10)||0);
 const where="published = TRUE AND ($1 = '' OR title ILIKE '%' || $1 || '%' OR artist ILIKE '%' || $1 || '%' OR mood ILIKE '%' || $1 || '%') AND ($2 = '' OR genre = $2) AND ($3 = '' OR mood ILIKE '%' || $3 || '%')";
 const {rows}=await db.query("SELECT id,title,artist,label,genre,mood,duration,audio_url,audio_key,youtube_url,cover_url,cover_key,license_type,license_url,credit_text,source_url,featured FROM tracks WHERE "+where+" ORDER BY featured DESC, created_at DESC LIMIT $4 OFFSET $5",[q,genre,mood,limit,offset]);
 const tracks=await Promise.all(rows.map(async t=>{
   if(t.audio_key)t.audio_url=await storage.url(t.audio_key,{ttl:3600});
   if(t.cover_key)t.cover_url=await storage.url(t.cover_key,{ttl:3600});
   return t;
 }));
 const count=await db.query("SELECT COUNT(*)::int AS total FROM tracks WHERE "+where,[q,genre,mood]);
 const genres=await db.query("SELECT DISTINCT genre FROM tracks WHERE published=TRUE AND genre<>'' ORDER BY genre");
 const moods=await db.query("SELECT DISTINCT mood FROM tracks WHERE published=TRUE AND mood<>'' ORDER BY mood");
 res.setHeader('Cache-Control','public, max-age=60, stale-while-revalidate=300');
 res.json({tracks,total:count.rows[0].total,limit,offset,genres:genres.rows.map(x=>x.genre),moods:moods.rows.map(x=>x.mood)});
}