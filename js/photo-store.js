// Specimen photos, kept in this browser (IndexedDB: localStorage is far too small for pictures).
// Like specimen-store.js, only this file should need to change when the backend exists.
// A photo: { id, specimenId, kind: 'pressed' | 'field', name, order, blob, thumb }, where blob is the photo
// (shrunk to at most 2400 px on its long side) and thumb a small copy for the collection log. They are kept as
// bytes ({type, data}), not Blobs: Safari can't keep Blobs in IndexedDB for a page opened from a file.
const PhotoStore=(()=>{
  const DB='byuh-herbarium-photos',STORE='photos',MAX=2400,THUMB=320;
  const KINDS={pressed:'Pressed specimen',field:'Field photo'};
  let dbp=null;
  function db(){
    if(!dbp)dbp=new Promise((res,rej)=>{
      const r=indexedDB.open(DB,1);
      r.onupgradeneeded=()=>{const s=r.result.createObjectStore(STORE,{keyPath:'id'});s.createIndex('specimenId','specimenId')};
      r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);
    });
    return dbp;
  }
  function req(r){return new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
  async function tx(mode,fn){
    const d=await db(),t=d.transaction(STORE,mode),out=fn(t.objectStore(STORE));
    await new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error||new Error('The browser could not save the photos'));t.onabort=()=>rej(t.error||new Error('Saving the photos was stopped (the browser may be out of space)'))});
    return out instanceof IDBRequest?out.result:out;
  }
  // pressed specimen photos first, then field photos, each in the order they were added
  const pack=async b=>b?{type:b.type,data:await b.arrayBuffer()}:null;
  const unpack=p=>p&&{...p,blob:p.blob&&!(p.blob instanceof Blob)?new Blob([p.blob.data],{type:p.blob.type}):p.blob,thumb:p.thumb&&!(p.thumb instanceof Blob)?new Blob([p.thumb.data],{type:p.thumb.type}):p.thumb};
  const sort=list=>list.sort((a,b)=>(a.kind===b.kind?0:a.kind==='pressed'?-1:1)||(a.order||0)-(b.order||0));

  async function list(specimenId){
    const d=await db();
    return sort((await req(d.transaction(STORE).objectStore(STORE).index('specimenId').getAll(specimenId))).map(unpack));
  }
  // every specimen's first photo (its pressed specimen photo if it has one), for the collection log: Map id -> photo
  async function covers(){
    const d=await db(),all=sort((await req(d.transaction(STORE).objectStore(STORE).getAll())).map(unpack)),m=new Map();
    for(const p of all)if(!m.has(p.specimenId))m.set(p.specimenId,p);
    return m;
  }

  // A picture file, shrunk for keeping: { blob, thumb }. A file the browser can't open (HEIC in Chrome, say) is
  // kept as it is, and shows wherever the browser can show it.
  async function shrink(file){
    let img;
    try{img=await createImageBitmap(file)}catch{return{blob:file,thumb:null}}
    const scaled=async(max,q)=>{
      const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));
      c.getContext('2d').drawImage(img,0,0,c.width,c.height);
      return new Promise(res=>c.toBlob(res,'image/jpeg',q));
    };
    const big=Math.max(img.width,img.height)>MAX||file.size>1.5e6||!/jpe?g|png|webp/i.test(file.type)?await scaled(MAX,0.88):file;
    const thumb=await scaled(THUMB,0.8);
    img.close&&img.close();
    return{blob:big||file,thumb};
  }

  // Make a specimen's photos exactly these, in this order: items are { id } for a photo already kept (its kind
  // may change), or { file } for a new one, each with a kind. Photos left out are deleted.
  async function setFor(specimenId,items){
    const prepared=await Promise.all(items.map(async(it,i)=>{
      if(it.file){const s=await shrink(it.file);return{id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),specimenId,kind:it.kind,name:it.file.name,order:i,blob:await pack(s.blob),thumb:await pack(s.thumb)}}
      return{...it,order:i};
    }));
    const d=await db(),old=await req(d.transaction(STORE).objectStore(STORE).index('specimenId').getAll(specimenId)),keep=new Set(prepared.map(p=>p.id));   // (as kept: bytes)
    await tx('readwrite',s=>{
      old.forEach(p=>{if(!keep.has(p.id))s.delete(p.id)});
      prepared.forEach(p=>{
        if(p.blob)s.put(p);   // a new photo
        else{const was=old.find(o=>o.id===p.id);if(was)s.put({...was,kind:p.kind,order:p.order})}
      });
    });
    return prepared.map(p=>p.name);
  }

  return{list,covers,setFor,KINDS};
})();
