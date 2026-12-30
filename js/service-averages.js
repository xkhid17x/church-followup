/* Average attendance for each service */
(function(){
  const card = document.createElement('div');
  card.className = 'x-card';
  card.innerHTML = '<h3>Average attendance per service</h3><div class="x-row"><label>Period<select id="saWeeks">'
    + '<option value="4">Last 4 weeks</option><option value="12" selected>Last 12 weeks</option><option value="52">Last 52 weeks</option></select></label></div>'
    + '<div id="saOut" aria-live="polite"></div>';
  document.getElementById('panel-reports').append(card);
  const out = document.getElementById('saOut');
  const read = async (key, fallback)=>{ const res = await storageApi.get(key); return res ? JSON.parse(res.value) : fallback; };

  async function draw(){
    out.textContent = 'Loading…';
    try{
      const from = new Date();
      from.setDate(from.getDate() - 7 * document.getElementById('saWeeks').value);
      const dates = (await read('attendanceDates', [])).filter(d=>d > dateKey(from)).sort();
      const days = await Promise.all(dates.map(d=>read('attendance:' + d, [])));
      const names = [...document.getElementById('checkinService').options];
      const totals = new Map(names.map(o=>[o.value, { label:o.text, people:0, meetings:0 }]));
      days.forEach(rows=>{
        const counted = [], present = new Set();
        // Older records may list someone in two Sunday services: keep the first only.
        [...rows].sort((a,b)=>String(a.time).localeCompare(String(b.time))).forEach(r=>{
          if(earlierCheckin(counted, r.id, r.service)) return;
          counted.push(r);
          const t = totals.get(r.service);
          if(!t) return;
          t.people++; present.add(r.service);
        });
        present.forEach(s=>totals.get(s).meetings++);
      });
      out.innerHTML = [...totals.values()].map(t=>'<p><b>' + escapeHtml(t.label) + '</b>: '
        + (t.meetings ? 'average ' + Math.round(t.people / t.meetings) + ' (' + t.meetings + ' date(s) recorded)' : 'no records yet') + '</p>').join('');
    }catch(e){
      console.error(e);
      out.textContent = 'Could not load. Check your connection and open this tab again.';
    }
  }
  document.getElementById('saWeeks').addEventListener('change', draw);
  document.querySelector('nav.tabs button[data-tab="reports"]').addEventListener('click', draw);
})();
