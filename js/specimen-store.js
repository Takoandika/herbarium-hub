// Temporary specimen storage, kept in this browser's localStorage.
// When the backend exists, only this file should need to change.
const SpecimenStore=(()=>{
  const KEY='byuh-herbarium-specimens';
  const SEEDED_KEY='byuh-herbarium-seeded';
  // Demo only: every specimen shows this photo until real photo uploads are stored.
  const DEMO_PHOTO='images/butterfly-pea.png';
  // Example record added once, so the log is never empty for a demo.
  const SAMPLE={
    id:'sample-butterfly-pea',
    common:'Butterfly pea flower',
    scientific:'Clitoria ternatea',
    family:'Fabaceae',
    collector:'Bella Rae Hunter',
    date:'2026-05-27',
    personal:'BRH-2',
    status:'Collected',
    collection:'BYUH_26_50',
    location:'Hauʻula, 21.60842 N -157.91246 W',
    habitat:'Growing up the back fence area. Some of the vine has died back already.',
    information:'',
    photoNames:[]
  };

  function read(){
    try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}
  }
  function saveAll(list){localStorage.setItem(KEY,JSON.stringify(list))}

  function all(){
    if(!localStorage.getItem(SEEDED_KEY)){
      const list=read();
      if(!list.some(item=>item.id===SAMPLE.id))list.unshift(SAMPLE);
      saveAll(list);
      localStorage.setItem(SEEDED_KEY,'1');
    }
    return read();
  }
  function get(id){return all().find(item=>item.id===id)||null}

  function add(specimen){
    const record={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),...specimen};
    const list=all();
    list.push(record);
    saveAll(list);
    return record;
  }
  function update(id,changes){
    const list=all();
    const index=list.findIndex(item=>item.id===id);
    if(index<0)return false;
    list[index]={...list[index],...changes,id};
    saveAll(list);
    return true;
  }

  return{all,get,add,update,DEMO_PHOTO};
})();
