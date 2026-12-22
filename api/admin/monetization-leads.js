import { db, admin } from 'hatchable';
export const access = 'admin';
export const methods = ['GET','PUT'];
export default async function(req,res){
  if(!await admin.require(req,res)) return;
  if(req.method==='GET'){
    const r=await db.query('SELECT id,service,name,email,whatsapp,details,status,admin_note,created_at,updated_at FROM monetization_leads ORDER BY created_at DESC LIMIT 300');
    return res.json({leads:r.rows,total:r.rows.length});
  }
  if(req.method==='PUT'){
    const b=req.body||{},id=Number(b.id),status=String(b.status||''),note=String(b.admin_note||'').slice(0,1000);
    if(!Number.isSafeInteger(id)||id<1) return res.status(400).json({error:'Invalid request ID.'});
    if(!['new','contacted','approved','rejected','completed'].includes(status)) return res.status(400).json({error:'Invalid status.'});
    const r=await db.query('UPDATE monetization_leads SET status=$1,admin_note=$2,updated_at=now() WHERE id=$3 RETURNING id',[status,note,id]);
    if(!r.rows.length) return res.status(404).json({error:'Request not found.'});
    return res.json({ok:true});
  }
  return res.status(405).json({error:'Method not allowed'});
}