import { db } from 'hatchable';
export const access = 'public';
export const methods = ['POST'];
export default async function(req,res){
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed'});
  const b=req.body||{};
  if(String(b.website||'').trim()) return res.status(200).json({ok:true});
  const service=String(b.service||'').trim();
  const name=String(b.name||'').trim().slice(0,100);
  const email=String(b.email||'').trim().toLowerCase().slice(0,180);
  const whatsapp=String(b.whatsapp||'').trim().slice(0,40);
  const details=String(b.details||'').trim().slice(0,1500);
  if(!['premium_membership','artist_promotion','sponsored_playlist','affiliate'].includes(service)) return res.status(400).json({error:'Choose a valid service.'});
  if(name.length<2||!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({error:'Enter your name and a valid email address.'});
  if(details.length<5) return res.status(400).json({error:'Please add a few details about your request.'});
  const recent=await db.query("SELECT COUNT(*)::int AS n FROM monetization_leads WHERE email=$1 AND created_at > now() - interval '10 minutes'",[email]);
  if(recent.rows[0].n>=3) return res.status(429).json({error:'Too many requests. Please try again later.'});
  const r=await db.query('INSERT INTO monetization_leads(service,name,email,whatsapp,details) VALUES($1,$2,$3,$4,$5) RETURNING id,created_at',[service,name,email,whatsapp,details]);
  return res.status(201).json({ok:true,id:r.rows[0].id,message:'Request received. TX GAMING will contact you after reviewing it.'});
}