/* Manual check-in, insights */
(function(){
const $=id=>document.getElementById(id), esc=s=>escapeHtml(String(s??''));
const age=m=>m.ageGroup||m.group||'Unassigned';
function card(panel,id,title,body,first){
  const d=document.createElement('div'); d.className='x-card'; d.id=id;
  d.innerHTML='<h3>'+title+'</h3>'+body; const p=$(panel);
  if(p) first?p.prepend(d):p.append(d); return d;
}
card('panel-checkin','xManual','Manual check-in','<div class="x-row"><input id="xName" list="xNames" placeholder="Member name" aria-label="Member name"><datalist id="xNames"></datalist><button class="primary" id="xIn">Check in</button></div><p id="xMsg" aria-live="polite"></p><p class="x-note">📷 This camera records attendance for members who agreed. Ask us to check you in by name instead.</p>');

$('xName').addEventListener('focus',()=>{$('xNames').innerHTML=state.members.map(m=>'<option value="'+esc(m.name)+'">').join('');});
$('xIn').addEventListener('click',async()=>{
  const m=state.members.find(x=>x.name.toLowerCase()===$('xName').value.trim().toLowerCase());
  if(!m){$('xMsg').textContent='No member with that name.';return;}
  const service=$('checkinService').value, list=await loadAttendance(state.todayKey);
  const earlier=earlierCheckin(list,m.id,service);
  if(earlier){$('xMsg').textContent=m.name+' is already checked in at '+earlier.service+'.';return;}
  list.push({id:m.id,name:m.name,group:age(m),ageGroup:age(m),contact:m.contact||'',address:m.address||'',invitedBy:m.invitedBy||'',regular:m.regular||'Yes',service,dateAttended:state.todayKey,time:new Date().toISOString()});
  state.attendanceToday=list; await saveAttendance(state.todayKey,list);
  await markFollowupAttendance(m.id,state.todayKey,true); renderTodayList();
  $('xName').value=''; $('xMsg').textContent=m.name+' checked in.';
});

/* Attendance history: only Sundays that have records count */
async function history(limit){
  const res=await storageApi.get('attendanceDates'); let d=[];
  try{d=JSON.parse(res.value)}catch(e){}
  d=d.filter(k=>new Date(k+'T12:00').getDay()===0).sort().slice(-limit);
  return Promise.all(d.map(async k=>({date:k,rows:await loadAttendance(k)})));
}
function missed(id,h){let n=0;for(let i=h.length-1;i>=0;i--){if(h[i].rows.some(r=>String(r.id)===String(id)))break;n++;}return n;}

/* Insights report */
card('panel-reports','xRep','Insights','<div class="x-row"><label>Period<select id="xWeeks"><option value="4">Last 4 Sundays</option><option value="12" selected>Last 12 Sundays</option><option value="52">Last 52 Sundays</option></select></label><button class="ghost" id="xCsv">Export CSV</button></div><div id="xOut"></div>',true);
let csv=[];
const bars=(pairs)=>{const max=Math.max(1,...pairs.map(p=>p[1]));return pairs.map(([k,v])=>'<div class="x-bar"><span>'+esc(k)+'</span><i style="width:'+(v/max*55)+'%"></i><b>'+v+'</b></div>').join('')||'<p>No data.</p>';};
async function drawReport(){
  const h=await history(+$('xWeeks').value);
  const counts=h.map(w=>[w.date,new Set(w.rows.map(r=>String(r.id))).size]);
  const tally=f=>{const t={};h.forEach(w=>w.rows.forEach(r=>{const k=f(r)||'Unassigned';t[k]=(t[k]||0)+1;}));return Object.entries(t);};
  const from=h[0]?.date||todayISO();
  const out=state.members.flatMap(m=>fuContacts(m.id).filter(e=>!e.automatic&&e.date>=from).map(e=>({m,e})));
  const reached=new Set(out.map(o=>o.m.id)), back=[...reached].filter(id=>fuBucket(id)==='back').length;
  const avg=counts.length?Math.round(counts.reduce((s,c)=>s+c[1],0)/counts.length):0;
  const gone=state.members.map(m=>[m.name,missed(m.id,h)]).filter(p=>p[1]>=3).sort((a,b)=>b[1]-a[1]);
  const stat=(v,l)=>'<div class="fu-report-stat"><b>'+v+'</b><span>'+l+'</span></div>';
  $('xOut').innerHTML='<div class="fu-report-summary">'+stat(avg,'Average per Sunday')+stat(out.length,'Follow-ups made')+stat(out.length?Math.round(out.filter(o=>o.e.replied).length/out.length*100)+'%':'–','Reply rate')+stat(back,'Came back')+'</div><h4>Attendance per Sunday</h4>'+bars(counts)+'<h4>Check-ins by group</h4>'+bars(tally(r=>r.ageGroup))+'<h4>Check-ins by service</h4>'+bars(tally(r=>r.service))+'<h4>Missed 3 or more Sundays in a row ('+gone.length+')</h4><p>'+(gone.map(p=>esc(p[0])+' ('+p[1]+')').join(', ')||'None')+'</p>';
  csv=[['Sunday','Attendance'],...counts,[],['Member','Missed in a row'],...gone];
}
$('xWeeks').addEventListener('change',drawReport);
$('xCsv').addEventListener('click',()=>downloadText('insights-'+todayISO()+'.csv',csv.map(r=>r.map(csvCell).join(',')).join('\n')));
/* Dashboard: executive summary */
async function drawDash(){
  const h=await history(8), last=h[h.length-1];
  const n=w=>w?new Set(w.rows.map(r=>String(r.id))).size:0;
  const total=state.members.length, recent=h.slice(-4);
  const avg=recent.length?Math.round(recent.reduce((s,w)=>s+n(w),0)/recent.length):0;
  const present=n(last), change=h.length>1?present-n(h[h.length-2]):null;
  const need=h.length>1?state.members.filter(m=>missed(m.id,h)>=2).length:'–';
  const month=todayISO().slice(0,7);
  const done=state.members.flatMap(m=>fuContacts(m.id)).filter(e=>!e.automatic&&e.date.startsWith(month)).length;
  const card=(v,title,sub,tab)=>'<button type="button" class="dash-card" data-go="'+tab+'"><span>'+title+'</span><b>'+v+'</b><small>'+sub+'</small></button>';
  $('dashNote').textContent=last?'Latest Sunday on record: '+last.date:'No Sunday attendance recorded yet.';
  $('dashCards').innerHTML=card(total,'Total members','In the directory','members')
    +card(present,'Present last Sunday',change===null?'':(change>=0?'▲ ':'▼ ')+Math.abs(change)+' vs the Sunday before','reports')
    +card(total?Math.round(present/total*100)+'%':'–','Attendance rate','Of all members','reports')
    +card(avg,'Average attendance','Last '+recent.length+' Sundays','reports')
    +card(need,'Need follow-up','Missed 2+ Sundays in a row','followup')
    +card(done,'Follow-ups made','This month','followup');
}
$('dashCards').addEventListener('click',e=>{const c=e.target.closest('[data-go]'); if(c) document.querySelector('nav.tabs button[data-tab="'+c.dataset.go+'"]').click();});
document.querySelectorAll('nav.tabs button').forEach(b=>b.addEventListener('click',()=>{const t=b.dataset.tab; if(t==='dashboard')drawDash(); if(t==='reports')drawReport();}));
})();
