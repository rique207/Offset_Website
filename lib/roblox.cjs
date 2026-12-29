/* Public Roblox data only. No cookies, API keys or personal credentials. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OffsetRoblox=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const groupId=244968556, usernames=['lovevyrn','rikdevv','ZitDex','ZNinja1212'];
 const validId=n=>Number.isSafeInteger(n)&&n>0;
 const num=n=>Number.isFinite(n)&&n>=0?n:null;
 const cdn=url=>typeof url==='string'&&/^https:\/\/[^/]+\.rbxcdn\.com\//i.test(url)?url:null;
 const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,(i+1)*n));
 const settled=async a=>(await Promise.allSettled(a)).flatMap(r=>r.status==='fulfilled'?r.value:[]);
 function client({fetcher=globalThis.fetch, domains=['roblox.com','roproxy.com'], timeout=4000, budget=24000,groupId:requestedGroup=groupId}={}){
  const groupIdForRequest=requestedGroup;
  const deadline=Date.now()+budget;
  async function get(service,path,options={},validate=x=>x&&typeof x==='object'){
   let last;for(const domain of domains){const left=deadline-Date.now();if(left<=0)break;
    try{const response=await fetcher(`https://${service}.${domain}${path}`,{...options,credentials:'omit',headers:{Accept:'application/json',...options.headers},signal:AbortSignal.timeout(Math.max(1,Math.min(timeout,left)))});
     if(!response.ok)throw Error(`${service} HTTP ${response.status}`);const data=await response.json();if(!validate(data))throw Error('Unexpected Roblox response');return data;
    }catch(e){last=e;}
   }throw last||Error('Request deadline exceeded');
  }
  const list=x=>Array.isArray(x?.data);
  async function roster(){let error;for(const version of ['gamesV2','games']){try{
    const result=[];let cursor='',seen=new Set();for(let i=0;i<100;i++){
     const q=new URLSearchParams({accessFilter:'Public',limit:'50',sortOrder:'Asc'});if(cursor)q.set('cursor',cursor);
     const page=await get('games',`/v2/groups/${groupIdForRequest}/${version}?${q}`,{},list);
     if(page.data.some(g=>!validId(g.id??g.universeId)))throw Error('Invalid universe IDs');
     result.push(...page.data);cursor=page.nextPageCursor||'';
     if(!cursor)return [...new Map(result.map(g=>[g.id??g.universeId,g])).values()];
     if(seen.has(cursor))throw Error('Repeated cursor');seen.add(cursor);
    }throw Error('Pagination incomplete');
   }catch(e){error=e;}}throw error;}
  async function stats(){const [group,rows]=await Promise.all([get('groups',`/v1/groups/${groupIdForRequest}`,{},g=>num(g?.memberCount)!==null).catch(()=>null),roster().catch(()=>null)]);
   const members=num(group?.memberCount);if(rows===null)return {games:null,visits:null,players:null,members,partial:true,updatedAt:new Date().toISOString()};
   const ids=rows.map(g=>g.id??g.universeId);
   const [details,images]=await Promise.all([
    settled(chunks(ids,50).map(async c=>(await get('games',`/v1/games?universeIds=${c.join(',')}`,{},list)).data)),
    settled(chunks(ids,50).map(async c=>{try{const data=(await get('thumbnails',`/v1/games/multiget/thumbnails?universeIds=${c.join(',')}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`,{},list)).data;return data.map(g=>({id:g.universeId,image:cdn(g.thumbnails?.find(t=>t.state==='Completed')?.imageUrl)}));}catch(e){const data=(await get('thumbnails',`/v1/games/icons?universeIds=${c.join(',')}&size=512x512&format=Png&isCircular=false`,{},list)).data;return data.map(g=>({id:g.targetId,image:cdn(g.imageUrl)}));}}))]);
   const dm=new Map(details.map(g=>[g.id,g])),im=new Map(images.map(g=>[g.id,g.image]));
   const games=rows.map(g=>{const id=g.id??g.universeId,d=dm.get(id);return {id,name:d?.name||g.name||'Experience',placeId:d?.rootPlaceId??g.rootPlace?.id??g.rootPlaceId??null,visits:num(d?.visits??g.placeVisits??g.visits),playing:num(d?.playing??g.playing),image:im.get(id)||null};}).sort((a,b)=>(b.visits??-1)-(a.visits??-1));
   const total=key=>games.every(g=>g[key]!==null)?games.reduce((s,g)=>s+g[key],0):null;
   const visits=total('visits'),players=total('playing');return {games,visits,players,members,partial:[visits,players,members].some(x=>x===null),updatedAt:new Date().toISOString()};
  }
  async function team(names=usernames){const allowed=names.filter(n=>usernames.some(a=>a.toLowerCase()===n.toLowerCase()));const found=new Map();const key=n=>n.toLowerCase();
   const record=(u,n)=>{if(validId(u?.id)&&key(String(u.name||''))===key(n))found.set(key(n),u.id);};
   try{const data=await get('users','/v1/usernames/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usernames:allowed,excludeBannedUsers:true})},list);for(const n of allowed){const u=data.data.find(u=>key(String(u.requestedUsername||u.name||''))===key(n));if(u)record(u,n);}}catch(e){}
   await Promise.all(allowed.filter(n=>!found.has(key(n))).map(async n=>{try{const data=await get('users',`/v1/users/search?keyword=${encodeURIComponent(n)}&limit=10`,{},list);record(data.data.find(u=>key(String(u.name||''))===key(n)),n);}catch(e){}}));
   const avatars={};const remaining=()=>[...found].filter(([n])=>!avatars[n]);
   for(const size of ['420x420','150x150']){if(!remaining().length)break;try{const data=await get('thumbnails',`/v1/users/avatar-headshot?userIds=${remaining().map(([,id])=>id).join(',')}&size=${size}&format=Png&isCircular=false`,{},list);for(const [n,id] of remaining()){const t=data.data.find(t=>t.targetId===id&&t.state==='Completed');if(cdn(t?.imageUrl))avatars[n]={image:t.imageUrl,userId:id};}}catch(e){}}
   return {avatars,partial:Object.keys(avatars).length<allowed.length,updatedAt:new Date().toISOString()};
  }
  return {stats,team};
 }
 return {client,groupId,usernames,cdn};
});
