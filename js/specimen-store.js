// Temporary specimen storage, kept in this browser's localStorage.
// When the backend exists, only this file should need to change.
const SpecimenStore=(()=>{
  const KEY='byuh-herbarium-specimens';
  // Demo only: every specimen shows this photo until real photo uploads are stored.
  const DEMO_PHOTO='images/butterfly-pea.png';

  function all(){
    try{return JSON.parse(localStorage.getItem(KEY))||[]}catch{return[]}
  }
  function saveAll(list){localStorage.setItem(KEY,JSON.stringify(list))}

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
    if(index<0)return;
    list[index]={...list[index],...changes};
    saveAll(list);
  }

  return{all,add,update,DEMO_PHOTO};
})();
