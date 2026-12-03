const {client}=require('../lib/roblox');
let cache=null, pending=null;
module.exports=async function(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 try{
  if(!pending)pending=client({groupId:34852864}).stats().finally(()=>{pending=null});
  let data=await pending;
  if(data.games===null&&data.members===null){if(!cache)return res.status(503).json({error:'Roblox unavailable'});data={...cache,stale:true};}
  else if(!data.partial)cache=data;
  res.setHeader('Cache-Control',data.partial||data.stale?'public, s-maxage=15':'public, s-maxage=60, stale-while-revalidate=300');return res.status(200).json(data);
 }catch(e){if(cache)return res.status(200).json({...cache,stale:true});return res.status(503).json({error:'Roblox unavailable'});}
};
