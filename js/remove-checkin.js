/* Remove one check-in from today's list */
state.removedCheckins = new Set();
document.getElementById('todayList').addEventListener('click', async e=>{
  const btn = e.target.closest('[data-remove-id]');
  if(!btn) return;
  const id = btn.dataset.removeId, service = btn.dataset.removeService, day = state.todayKey;
  const same = r => String(r.id) === id && (r.service || '') === service;
  const record = state.attendanceToday.find(same);
  if(!record || !confirm('Remove the ' + service + ' check-in of ' + record.name + '?\n\nPROCEED?')) return;
  btn.disabled = true;
  const skip = day + '|' + id + '|' + service;
  state.removedCheckins.add(skip);
  const read = async (key, fallback)=>{ const res = await storageApi.get(key); return res ? JSON.parse(res.value) : fallback; };
  try{
    const rows = (await read('attendance:' + day, [])).filter(r=>!same(r));
    await storageApi.set('attendance:' + day, JSON.stringify(rows));
    state.attendanceToday = rows;
    renderTodayList();
  }catch(err){
    console.error(err);
    state.removedCheckins.delete(skip);
    btn.disabled = false;
    alert('Could not remove the check-in. Check your connection, then try again.');
    return;
  }
  // If that was their only check-in today, put back their previous last-attended date.
  try{
    if(state.attendanceToday.some(r=>String(r.id) === id)) return;
    const contacts = await read('followupContacts', {});
    if(!contacts[id] || contacts[id].lastAttended !== day) return;
    const dates = (await read('attendanceDates', [])).filter(d=>d < day).sort().reverse();
    let last = null;
    for(const d of dates){
      if((await read('attendance:' + d, [])).some(r=>String(r.id) === id)){ last = d; break; }
    }
    contacts[id].lastAttended = last;
    await storageApi.set('followupContacts', JSON.stringify(contacts));
    state.contacts = contacts;
  }catch(err){ console.error('Could not update last attended:', err); }
});
