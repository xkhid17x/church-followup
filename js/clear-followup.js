/* Clear the follow-up list (keeps members, attendance and last-attended dates) */
document.getElementById('fuClearBtn').addEventListener('click', async ()=>{
  if(!confirm('Clear the whole follow-up list on all devices?\n\nAll follow-up notes, replies and prayer requests will be removed. A backup file downloads first. Members and attendance are kept.')) return;
  try{
    const res = await storageApi.get('followupContacts');
    const contacts = res ? JSON.parse(res.value) : {};
    downloadText(JSON.stringify(contacts, null, 2), 'followup-backup-' + dateKey(new Date()) + '.json', 'application/json');

    // Remember the last finished Sunday so its absences are not logged again.
    const now = new Date(), sunday = new Date(now);
    let back = now.getDay();
    if(back === 0 && now.getHours() < 18) back = 7;
    sunday.setDate(sunday.getDate() - back);
    await storageApi.set('followupClearedSunday', JSON.stringify(dateKey(sunday)));

    const next = {};
    for(const [id, r] of Object.entries(contacts)) next[id] = { lastAttended: r.lastAttended || null, entries: [] };
    await storageApi.set('followupContacts', JSON.stringify(next));
    state.contacts = next;
    renderFollowup();
    showToast('Follow-up list cleared.');
  }catch(e){
    console.error(e);
    alert('Could not clear the list. Check your connection, then try again.');
  }
});
