/* Newcomer tracking: becomes regular after 3 visit days within 2 months */
(function(){
const VISITS=3, MONTHS=2;
const $=id=>document.getElementById(id), esc=s=>escapeHtml(String(s??''));

// Throws on a failed load, so a bad connection is never read as "no records".
async function read(key, fallback){
  const res=await storageApi.get(key);
  return res ? JSON.parse(res.value) : fallback;
}
const isNewcomer=m=>!!m.newcomerSince || (m.fromRoster===false && String(m.regular).toLowerCase()==='no');
const regDay=m=>{const iso=m.newcomerSince||m.registeredAt||m.enrolledAt; return iso?dateKey(new Date(iso)):dateKey(new Date());};

// Date of the 3rd visit day that falls within 2 months, or null.
function qualifiedOn(days){
  for(let i=0;i+VISITS-1<days.length;i++){
    const end=new Date(days[i]+'T12:00'); end.setMonth(end.getMonth()+MONTHS);
    const third=days[i+VISITS-1];
    if(third<=dateKey(end)) return third;
  }
  return null;
}

async function update(){
  const members=await read('members',[]);
  const list=members.filter(isNewcomer);
  if(!list.length) return [];
  const earliest=list.map(regDay).sort()[0];
  const dates=(await read('attendanceDates',[])).filter(d=>d>=earliest).sort();
  const days=await Promise.all(dates.map(async d=>({d,rows:await read('attendance:'+d,[])})));
  const changes=new Map();
  const result=list.map(m=>{
    const visits=days.flatMap(x=>x.rows.filter(r=>String(r.id)===String(m.id)).map(r=>({date:x.d,service:r.service,time:r.time||''})))
      .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
    const uniq=[...new Set(visits.map(v=>v.date))];
    const change={};
    if(!m.newcomerSince) change.newcomerSince=m.registeredAt||m.enrolledAt||new Date().toISOString();
    const q=qualifiedOn(uniq);
    if(q && !m.becameRegularOn){ change.becameRegularOn=q; change.regular='Yes'; }
    if(Object.keys(change).length) changes.set(m.id,change);
    return {m:{...m,...change}, visits, count:uniq.length, first:visits[0]};
  });
  if(changes.size){
    // Re-read just before saving so recent edits from other devices are kept.
    const fresh=await read('members',[]);
    if(!fresh.length) return result;
    const next=fresh.map(m=>changes.has(m.id)?{...m,...changes.get(m.id)}:m);
    await storageApi.set('members',JSON.stringify(next));
    state.members=next.map(m=>({...m,fromRoster:m.fromRoster!==false}));
    rebuildMatcher();
    result.filter(r=>changes.get(r.m.id)?.becameRegularOn).forEach(r=>showToast(r.m.name+' is now a regular attendee'));
  }
  return result;
}
// Run one update at a time.
let queue=Promise.resolve();
const refresh=()=>{const p=queue.then(update); queue=p.catch(()=>{}); return p;};

const card=document.createElement('div');
card.className='x-card'; card.id='xNew';
card.innerHTML='<h3>Newcomers</h3><div class="x-row">'
 +'<label>Month<input type="month" id="ncMonth"></label>'
 +'<label>First service<select id="ncService"><option value="">All services</option></select></label>'
 +'<button type="button" id="ncCsv">Export CSV</button></div>'
 +'<p id="ncSummary" aria-live="polite"></p><div class="x-list" id="ncList" style="max-height:420px"></div>';
$('panel-dashboard').append(card);
$('ncService').append(...[...$('checkinService').options].map(o=>new Option(o.text,o.value)));
$('ncMonth').value=dateKey(new Date()).slice(0,7);
let csv=[], drawNo=0;

async function draw(){
  const n=++drawNo;
  $('ncSummary').textContent='Loading…';
  let all;
  try{ all=await refresh(); }
  catch(e){ console.error(e); if(n===drawNo){$('ncSummary').textContent='Could not load. Check your connection and open this tab again.'; $('ncList').innerHTML=''; csv=[];} return; }
  if(n!==drawNo) return;
  const month=$('ncMonth').value, svc=$('ncService').value;
  const rows=all.map(r=>({...r,since:r.first?r.first.date:regDay(r.m),service:r.first?r.first.service:''}))
    .filter(r=>(!month||r.since.startsWith(month))&&(!svc||r.service===svc))
    .sort((a,b)=>a.since.localeCompare(b.since));
  const status=r=>r.m.becameRegularOn?'Regular since '+r.m.becameRegularOn
    :String(r.m.regular).toLowerCase()==='yes'?'Marked regular by staff':'Newcomer · '+r.count+' visit day(s)';
  const perService={};
  rows.forEach(r=>{const k=r.service||'No visit yet'; perService[k]=(perService[k]||0)+1;});
  $('ncSummary').textContent=rows.length+' newcomer(s)'+(rows.length?': '+Object.entries(perService).map(([k,v])=>k+' '+v).join(', '):'');
  $('ncList').innerHTML=rows.map(r=>'<label><span><b>'+esc(r.m.name)+'</b> · '+esc(r.m.ageGroup||r.m.group)+'<br>First visit: '+esc(r.first?r.since+', '+r.service:'none recorded')+'<br>'+esc(status(r))+'</span></label>').join('');
  csv=[['Name','Age group','Contact','First visit','First service','Visits','Status'],
    ...rows.map(r=>[r.m.name,r.m.ageGroup||r.m.group,r.m.contact||'',r.first?r.since:'',r.service,r.visits.map(v=>v.date+' '+v.service).join('; '),status(r)])];
}
$('ncMonth').addEventListener('change',draw);
$('ncService').addEventListener('change',draw);
$('ncCsv').addEventListener('click',()=>{if(csv.length) downloadText(csv.map(r=>r.map(csvCell).join(',')).join('\n'),'newcomers-'+($('ncMonth').value||'all')+'.csv','text/csv;charset=utf-8');});
document.querySelector('nav.tabs button[data-tab="dashboard"]').addEventListener('click',draw);

// Check for promotion after every saved check-in (face scan or manual).
const save=window.saveAttendance;
window.saveAttendance=async function(dKey,records){
  const ok=await save(dKey,records);
  if(ok) refresh().catch(e=>console.error('Newcomer update failed:',e));
  return ok;
};
})();
