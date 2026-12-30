/* Face consent, manual check-in, targeted follow-up and insights */
(function(){
const $=id=>document.getElementById(id), esc=s=>escapeHtml(String(s??''));
const age=m=>m.ageGroup||m.group||'Unassigned';
function card(panel,id,title,body,first){
  const d=document.createElement('div'); d.className='x-card'; d.id=id;
  d.innerHTML='<h3>'+title+'</h3>'+body; const p=$(panel);
  if(p) first?p.prepend(d):p.append(d); return d;
}
const note='Face check-in is optional. Tell members a camera is used, and get their agreement first (a parent’s for children).';
card('panel-checkin','xManual','Manual check-in','<div class="x-row"><input id="xName" list="xNames" placeholder="Member name" aria-label="Member name"><datalist id="xNames"></datalist><button class="primary" id="xIn">Check in</button></div><p id="xMsg" aria-live="polite"></p><p class="x-note">📷 This camera records attendance for members who agreed. Ask us to check you in by name instead.</p>');
['panel-enroll','panel-bulk'].forEach(p=>card(p,p+'-note','Before adding a face','<p>'+note+'</p>',true));

$('xName').addEventListener('focus',()=>{$('xNames').innerHTML=state.members.map(m=>'<option value="'+esc(m.name)+'">').join('');});
$('xIn').addEventListener('click',async()=>{
  const m=state.members.find(x=>x.name.toLowerCase()===$('xName').value.trim().toLowerCase());
  if(!m){$('xMsg').textContent='No member with that name.';return;}
  const service=$('checkinService').value, list=await loadAttendance(state.todayKey);
  if(list.some(r=>String(r.id)===String(m.id)&&r.service===service)){$('xMsg').textContent=m.name+' is already checked in.';return;}
  list.push({id:m.id,name:m.name,group:age(m),ageGroup:age(m),contact:m.contact||'',address:m.address||'',invitedBy:m.invitedBy||'',regular:m.regular||'Yes',service,dateAttended:state.todayKey,time:new Date().toISOString()});
  state.attendanceToday=list; await saveAttendance(state.todayKey,list);
  await markFollowupAttendance(m.id,state.todayKey,true); renderTodayList();
  $('xName').value=''; $('xMsg').textContent=m.name+' checked in.';
});

/* Consent: only members who agreed are matched by the camera */
$('panel-settings').insertAdjacentHTML('beforeend','<h3 class="set-cat">Privacy</h3>');
card('panel-settings','xConsent','Face check-in consent','<p>'+note+'</p><div id="xConsentList" class="x-list"></div>');
function drawConsent(){
  $('xConsentList').innerHTML=state.members.filter(m=>m.descriptor).map(m=>'<label><input type="checkbox" data-id="'+esc(m.id)+'"'+(m.faceConsent?' checked':'')+'> '+esc(m.name)+'</label>').join('')||'No enrolled faces.';
}
$('xConsentList').addEventListener('change',async e=>{
  const m=state.members.find(x=>String(x.id)===e.target.dataset.id); if(!m) return;
  m.faceConsent=e.target.checked; m.faceConsentDate=e.target.checked?todayISO():null;
  if(!await saveMembers()) alert('Could not save consent.'); rebuildMatcher();
});

/* Attendance history: only Sundays that have records count */
async function history(limit){
  const res=await storageApi.get('attendanceDates'); let d=[];
  try{d=JSON.parse(res.value)}catch(e){}
  d=d.filter(k=>new Date(k+'T12:00').getDay()===0).sort().slice(-limit);
  return Promise.all(d.map(async k=>({date:k,rows:await loadAttendance(k)})));
}
function missed(id,h){let n=0;for(let i=h.length-1;i>=0;i--){if(h[i].rows.some(r=>String(r.id)===String(id)))break;n++;}return n;}

/* Targeted follow-up */
const groups=['All','Kids','Youth','Yamo','Men','Ladies'];
card('panel-followup','xTarget','Targeted follow-up','<div class="x-row"><label>Group<select id="xGroup">'+groups.map(g=>'<option>'+g+'</option>').join('')+'</select></label><label>Missed Sundays<select id="xMiss"><option value="1">1 or more</option><option value="2" selected>2 or more</option><option value="3">3 or more</option><option value="4">4 or more</option><option value="0">Any</option></select></label><label>Show<select id="xWho"><option value="regular">Regulars</option><option value="all">Everyone</option><option value="due">Follow-up due</option></select></label></div><div id="xList" class="x-list"></div><div class="x-row"><label>Assigned to<input id="xBy"></label><label>Method<select id="xHow"><option>Text</option><option>Call</option><option>Visit</option><option>Chat</option></select></label><label>Next follow-up<input type="date" id="xNext"></label></div><div class="x-row"><button class="primary" id="xLog">Log for selected</button><button class="ghost" id="xCopy">Copy numbers</button></div>',true);
let drawNo=0;
async function drawTargets(){
  const n=++drawNo, h=await history(12); if(n!==drawNo) return;
  const g=$('xGroup').value, min=+$('xMiss').value, who=$('xWho').value;
  const rows=state.members.map(m=>({m,x:missed(m.id,h)})).filter(({m,x})=>(g==='All'||age(m)===g)&&x>=min&&(who!=='regular'||String(m.regular||'Yes').toLowerCase()==='yes')&&(who!=='due'||(fuNextDue(m.id)&&fuNextDue(m.id)<=todayISO()))).sort((a,b)=>b.x-a.x);
  $('xList').innerHTML=rows.map(({m,x})=>'<label><input type="checkbox" value="'+esc(m.id)+'"> <b>'+esc(m.name)+'</b> · '+esc(age(m))+' · missed '+x+' · '+esc(m.contact||'no number')+'</label>').join('')||'No one matches.';
}
['xGroup','xMiss','xWho'].forEach(i=>$(i).addEventListener('change',drawTargets));
const picked=()=>[...document.querySelectorAll('#xList input:checked')].map(c=>state.members.find(m=>String(m.id)===c.value)).filter(Boolean);
$('xCopy').addEventListener('click',()=>{const t=picked().map(m=>m.contact).filter(Boolean).join(', '); if(t) navigator.clipboard.writeText(t).then(()=>alert('Numbers copied.')); else alert('Select members who have numbers.');});
$('xLog').addEventListener('click',async()=>{
  const sel=picked(); if(!sel.length){alert('Select at least one member.');return;}
  await loadFollowup();
  sel.forEach((m,i)=>{const r=state.contacts[m.id]||{lastAttended:null,entries:[]};
    r.entries=[...(r.entries||[]),{id:'t'+Date.now()+'-'+i,date:todayISO(),method:$('xHow').value,by:$('xBy').value.trim(),replied:false,reply:'',prayer:'',next:$('xNext').value||null}];
    state.contacts[m.id]=r;});
  if(!await saveFollowup()){alert('Could not save.');return;}
  renderFollowup(); drawTargets(); alert('Logged for '+sel.length+'.');
});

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
document.querySelectorAll('nav.tabs button').forEach(b=>b.addEventListener('click',()=>{const t=b.dataset.tab; if(t==='dashboard')drawDash(); if(t==='followup')drawTargets(); if(t==='reports')drawReport(); if(t==='settings')drawConsent();}));
})();
