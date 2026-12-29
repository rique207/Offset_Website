import roblox from '../lib/roblox.cjs';
const {client}=roblox;
let cache={},pending=null;
export default async function(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
 try{if(!pending)pending=client().team().finally(()=>{pending=null});const data=await pending;cache={...cache,...data.avatars};
 if(!Object.keys(cache).length)return res.status(503).json({error:'Roblox avatars unavailable'});
 res.setHeader('Cache-Control',data.partial?'public, s-maxage=30':'public, s-maxage=3600, stale-while-revalidate=86400');return res.status(200).json({...data,avatars:cache});
 }catch(e){return Object.keys(cache).length?res.status(200).json({avatars:cache,stale:true}):res.status(503).json({error:'Roblox avatars unavailable'});}
};

