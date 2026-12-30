/* UI upgrade: screen-reader labels, current tab, password toggle, service by time of day */
(function(){
  const $=id=>document.getElementById(id);
  ['checkinService','checkinCameraSelect','checkinResSelect','checkinZoomSlider'].forEach(id=>{
    const el=$(id); if(el) el.setAttribute('aria-label',{checkinService:'Service',checkinCameraSelect:'Camera',checkinResSelect:'Resolution',checkinZoomSlider:'Zoom'}[id]);
  });
  ['checkinToast','checkinStatusText','todayCount','authMsg','enrollMsg','bulkMsg','editMemberMsg','editFaceMsg'].forEach(id=>{
    const el=$(id); if(el) el.setAttribute('aria-live','polite');
  });
  const tabs=[...document.querySelectorAll('nav.tabs button')];
  const mark=()=>tabs.forEach(b=>b.classList.contains('active')?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  tabs.forEach(b=>b.addEventListener('click',()=>{mark();window.scrollTo(0,0);}));
  mark();
  const pw=$('authPassword');
  if(pw){
    const t=document.createElement('button');
    t.type='button'; t.className='pw-toggle'; t.textContent='Show password';
    t.addEventListener('click',()=>{const show=pw.type==='password';pw.type=show?'text':'password';t.textContent=show?'Hide password':'Show password';});
    pw.after(t);
  }
  const svc=$('checkinService');
  if(svc){
    const now=new Date(), d=now.getDay(), h=now.getHours();
    if(d===3) svc.value='YAMO Fellowship 7:30 PM';
    else if(d===6) svc.value=h<15?'Ladies Fellowship 2:00 PM':'Youth Fellowship 4:00 PM';
    else svc.value=h<10?'8:45 AM':h<15?'10:30 AM':'4:00 PM';
  }
})();
