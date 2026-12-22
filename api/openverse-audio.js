export const access = 'public';
export const methods = ['GET'];
export default async function(req,res){
 const q=String(req.query.q||'').trim().slice(0,160);
 const page=Math.max(1,Math.min(50,Number.parseInt(req.query.page||'1',10)||1));
 if(!q){res.status(400).json({error:'Enter a search term.'});return;}
 const url=new URL('https://api.openverse.org/v1/audio/');
 url.searchParams.set('q',q);
 url.searchParams.set('page',String(page));
 url.searchParams.set('page_size','20');
 url.searchParams.set('license_type','commercial');
 url.searchParams.set('filter_dead','true');
 try{
  const response=await fetch(url.toString(),{headers:{'Accept':'application/json','User-Agent':'TXMusicHub/1.0'}});
  if(!response.ok){res.status(502).json({error:'External catalog is temporarily unavailable.'});return;}
  const data=await response.json();
  const results=(data.results||[]).map(x=>({
   id:x.id,title:x.title||'Untitled',artist:x.creator||'Unknown creator',
   license:x.license||'Unknown',license_version:x.license_version||'',
   license_url:x.license_url||'',source_url:x.foreign_landing_url||'',
   audio_url:x.url||'',provider:x.provider||x.source||'Openverse',
   attribution:x.attribution||'',duration:x.duration||null
  })).filter(x=>x.source_url);
  res.setHeader('Cache-Control','public, max-age=300, stale-while-revalidate=600');
  res.json({results,total:data.result_count||results.length,page,page_count:data.page_count||1,source:'Openverse',notice:'Check the original source page and license terms before reuse.'});
 }catch(e){res.status(502).json({error:'Could not reach the external music catalog.'});}
}