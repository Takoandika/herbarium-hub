// Specimen label maker: the BYU–Hawaii Herbarium label, laid out exactly like the example label
// (trash/BYUH_herbarium_label (example).pdf), drawn as a preview on a canvas and exported as a PDF.
// Both are drawn from one layout, in PDF points, so the preview is the PDF.
// Needs js/label-assets.js (fonts, logo) and js/vendor/jspdf.umd.min.js.
const SpecimenLabel=(()=>{
  // ── The example label's measurements, in points (1/72 inch) ──
  const PAGE={w:786.75,h:765};   // 10.927 × 10.625 in: the size the printer and process need
  const TRACK=0.05;              // letter spacing, in ems (Canva's "50")
  const TITLE={size:30.05,lines:[{text:'Brigham Young University - Hawaii',x:93.43,y:89.45},{text:'Herbarium',x:282.92,y:125.5}]};
  const BODY={size:20.27,x:56.08,y:157.85,step:30.96,right:712};   // first baseline, then one line every 30.96 pt; text wraps before x = 712
  const FOOT={x:55.47,ys:[632.37,663.17]};                         // Collected by / Collection #, always here
  const LOGO={x:329.25,y:647.46,w:140.25,h:100.53};
  const MIN_SIZE=12;   // a very long label shrinks its fields to fit above "Collected by", but never below this

  const A=window.LABEL_ASSETS;
  const FONT={regular:A.fonts.Regular,italic:A.fonts.Italic,bold:A.fonts.Bold};

  // A character's width (with the letter spacing) in points
  function charW(font,c,size){const w=FONT[font].widths[c];return ((w==null?FONT[font].widths['?']:w)/1000+TRACK)*size}
  function textW(font,text,size){let w=0;for(const c of text)w+=charW(font,c,size);return w}

  // ── What goes on the label, from the form's fields ──
  // Location may hold the GPS too ("Hauʻula, 21.60842 N -157.91246 W"): the coordinates go on the GPS line.
  const COORDS=/(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i;
  function splitLocation(text){
    const s=(text||'').trim(),m=s.match(COORDS);
    if(!m||!/\./.test(m[1]+m[3]))return{place:s,gps:''};
    return{place:s.slice(0,m.index).replace(/[\s,;·–-]+$/,'').trim(),gps:m[0].trim()};
  }
  // Location and GPS: their own fields; records from before the GPS field had the coordinates in Location
  function placeAndGps(s){const g=(s.gps||'').trim();return g?{place:(s.location||'').trim(),gps:g}:splitLocation(s.location)}
  function formatDate(iso){const m=(iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?`${m[2]}/${m[3]}/${m[1]}`:(iso||'')}
  function formatTime(t){
    const m=(t||'').match(/^(\d{1,2}):(\d{2})/);if(!m)return t||'';
    let h=+m[1];const ap=h<12?'AM':'PM';h=h%12||12;return h+(m[2]==='00'?'':':'+m[2])+ap;
  }
  function fieldsOf(s){
    const loc=placeAndGps(s),when=[formatDate(s.date),formatTime(s.time)].filter(Boolean).join('; ');
    const info=(s.information||'').trim();   // (Surrounding Species / Habitat is additional information: not on the label)
    return{
      top:[['Common Name:',s.common],['Hawaiian Name:',s.hawaiian],['Scientific Name:',s.scientific,'italic'],['Family:',s.family],
           ['Location:',loc.place],['GPS:',loc.gps],['Time & Date:',when],['Plant Information:',info]],
      foot:[['Collected by:',s.collector],['Collection #:',s.collection]]
    };
  }

  // ── Layout: every run of text with its font, size and place ──
  // One field: its title, then its value, wrapping word by word back to the left margin.
  function flow(label,value,valueFont,size,x0,right){
    const words=[{t:label,f:'bold'}];   // the field's title in bold, its value in regular (or italic)
    (value||'').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).forEach(t=>words.push({t,f:valueFont||'regular'}));
    const lines=[[]];let x=x0;
    words.forEach((w,i)=>{
      const space=i?charW(w.f,' ',size):0,ww=textW(w.f,w.t,size);
      if(i&&x+space+ww>right&&lines[lines.length-1].length){lines.push([]);x=x0}
      else x+=space;
      if(ww>right-x0){   // one word longer than the whole line: break it
        let part='';for(const c of w.t){if(x+textW(w.f,part+c,size)>right&&part){lines[lines.length-1].push({text:part,font:w.f,x});lines.push([]);x=x0;part=''}part+=c}
        w={t:part,f:w.f};
      }
      const line=lines[lines.length-1],last=line[line.length-1];
      if(last&&last.font===w.f&&x>x0)last.text+=' '+w.t;   // one run per font on a line
      else line.push({text:w.t,font:w.f,x});
      x+=textW(w.f,w.t,size);
    });
    return lines;
  }
  function layout(specimen){
    const F=fieldsOf(specimen||{}),runs=[];
    TITLE.lines.forEach(l=>runs.push({text:l.text,font:'bold',size:TITLE.size,x:l.x,y:l.y}));
    // the fields at the top, smaller if they would run into "Collected by"
    const room=FOOT.ys[0]-BODY.step;
    let size=BODY.size,lines;
    for(;;){
      const k=size/BODY.size;
      lines=F.top.flatMap(([l,v,f])=>flow(l,v,f,size,BODY.x,BODY.right));
      if(BODY.y+(lines.length-1)*BODY.step*k<=room||size<=MIN_SIZE)break;
      size=Math.max(MIN_SIZE,size-0.25);
    }
    const k=size/BODY.size;
    lines.forEach((line,i)=>line.forEach(r=>runs.push({...r,size,y:BODY.y+i*BODY.step*k})));
    const overflow=BODY.y+(lines.length-1)*BODY.step*k>room;
    // Collected by and Collection #: one line each, smaller if they are too long for it
    F.foot.forEach(([l,v],i)=>{
      const text=(v||'').trim(),w=s=>textW('bold',l,s)+(text?textW('regular',' '+text,s):0);
      const fs=Math.max(MIN_SIZE,Math.min(BODY.size,BODY.size*(BODY.right-FOOT.x)/w(BODY.size)));
      runs.push({text:l,font:'bold',size:fs,x:FOOT.x,y:FOOT.ys[i]});
      if(text)runs.push({text,font:'regular',size:fs,x:FOOT.x+textW('bold',l,fs)+charW('regular',' ',fs),y:FOOT.ys[i]});
    });
    return{runs,shrunk:size<BODY.size,overflow,size};
  }

  // ── The preview: a canvas, drawn character by character at the PDF's positions ──
  let fontsReady=null,logoImg=null;
  function b64ToBuf(b64){const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}
  function ready(){
    if(!fontsReady)fontsReady=Promise.all([
      ['regular','normal','400'],['italic','italic','400'],['bold','normal','700']
    ].map(([k,style,weight])=>{const f=new FontFace('HerbariumLabel',b64ToBuf(FONT[k].data),{style,weight});document.fonts.add(f);return f.load()})
    .concat(new Promise(res=>{logoImg=new Image();logoImg.onload=res;logoImg.onerror=res;logoImg.src=A.logo})));
    return fontsReady;
  }
  const CSS_FONT={regular:'400',italic:'italic 400',bold:'700'};
  async function draw(canvas,specimen){
    await ready();
    const L=layout(specimen),cssW=canvas.clientWidth||600,dpr=window.devicePixelRatio||1,scale=cssW/PAGE.w;
    canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(PAGE.h*scale*dpr);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(scale*dpr,0,0,scale*dpr,0,0);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,PAGE.w,PAGE.h);
    ctx.fillStyle='#000';ctx.textBaseline='alphabetic';
    for(const r of L.runs){
      ctx.font=`${CSS_FONT[r.font]} ${r.size}px HerbariumLabel`;
      let x=r.x;for(const c of r.text){ctx.fillText(c,x,r.y);x+=charW(r.font,c,r.size)}
    }
    if(logoImg&&logoImg.naturalWidth)ctx.drawImage(logoImg,LOGO.x,LOGO.y,LOGO.w,LOGO.h);
    return L;
  }

  // ── The PDF: the same runs, Montserrat embedded, the page the example's size ──
  // One label, or several (an array): one page each, in order.
  function pdf(specimens){
    const list=Array.isArray(specimens)?specimens:[specimens];
    const {jsPDF}=window.jspdf;
    const doc=new jsPDF({unit:'pt',format:[PAGE.w,PAGE.h],orientation:'landscape',compress:true});
    for(const [k,style] of [['regular','normal'],['italic','italic'],['bold','bold']]){
      doc.addFileToVFS(FONT[k].file,FONT[k].data);doc.addFont(FONT[k].file,'Montserrat',style);
    }
    const STYLE={regular:'normal',italic:'italic',bold:'bold'};
    list.forEach((specimen,i)=>{
      if(i)doc.addPage([PAGE.w,PAGE.h],'landscape');
      doc.setTextColor(0,0,0);
      for(const r of layout(specimen).runs){
        doc.setFont('Montserrat',STYLE[r.font]);doc.setFontSize(r.size);
        doc.text(r.text,r.x,r.y,{charSpace:TRACK*r.size,baseline:'alphabetic'});
      }
      doc.addImage(A.logo,'PNG',LOGO.x,LOGO.y,LOGO.w,LOGO.h,'byuh-logo');   // (one copy of the logo, however many pages)
    });
    const one=list.length===1?list[0]:null;
    doc.setProperties({title:one?'BYU–Hawaii Herbarium label'+(one.collection?' '+one.collection:''):`BYU–Hawaii Herbarium labels (${list.length})`,creator:'BYU-H Herbarium Hub'});
    return doc;
  }
  // Several labels in one PDF, opened in a new tab with the print dialog (print, or Save as PDF to any folder).
  // Call it straight from a click, so the new tab isn't blocked. Returns 'print', or 'download' if the tab was blocked.
  function print(specimens){
    const doc=pdf(specimens);
    doc.autoPrint();   // Chrome, Edge and Firefox open the print dialog as the PDF opens
    const url=URL.createObjectURL(doc.output('blob'));
    const tab=window.open(url,'_blank');
    if(!tab){doc.save(printName(specimens));return 'download'}
    const ua=navigator.userAgent,safari=/Safari\//.test(ua)&&!/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(ua);
    if(safari)tab.addEventListener('load',()=>{try{tab.focus();tab.print()}catch{}});   // Safari's PDF viewer doesn't run the PDF's own print
    setTimeout(()=>URL.revokeObjectURL(url),10*60*1000);
    return 'print';
  }
  function printName(list){return list.length===1?fileName(list[0]):`herbarium_labels_${list.length}.pdf`}
  function fileName(s){
    const base=(s.collection||s.common||s.scientific||'specimen').trim().replace(/[^\w\-]+/g,'_').replace(/^_+|_+$/g,'')||'specimen';
    return base+'_label.pdf';
  }
  function save(specimen){const doc=pdf(specimen);doc.save(fileName(specimen));return fileName(specimen)}

  return{PAGE,layout,draw,pdf,save,print,fileName,splitLocation,placeAndGps,ready};
})();
