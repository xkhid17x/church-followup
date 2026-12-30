/* User roles: routes ministry heads through the database filters and sets up the screen */
(function(){
  if(!supa) return;
  const GROUPS = { Youth:'Youth', Yamo:'Yamo', Men:'Men (MOA)', Ladies:'Ladies', Kids:'Kids' };
  const ROLES = { super:'Super User', admin:'Church Admin', head:'Ministry Head' };
  let cached = null;
  const access = ()=> cached || (cached = (async ()=>{
    const { data } = await supa.auth.getSession();
    const email = data.session?.user.email.toLowerCase();
    const res = await supa.from('app_users').select('role,grp').eq('email', email).maybeSingle();
    if(res.error || !res.data){ cached = null; throw new Error(res.error ? res.error.message : 'This account has no role yet.'); }
    return { email, ...res.data };
  })());
  const rpc = async (name, args)=>{
    const { data, error } = await supa.rpc(name, args);
    if(error) throw new Error(error.message);
    return data;
  };
  const wrap = data => data === null ? null : { value: JSON.stringify(data) };
  const direct = { get:storageApi.get, set:storageApi.set, remove:storageApi.remove };
  storageApi.get = async k => (await access()).role === 'head' ? wrap(await rpc('head_get', {k})) : direct.get(k);
  storageApi.set = async (k, v) => (await access()).role === 'head' ? wrap(await rpc('head_set', {k, v:JSON.parse(v)})) : direct.set(k, v);
  storageApi.remove = async k => (await access()).role === 'head' ? rpc('head_set', {k, v:[]}) : direct.remove(k);

  const $ = id => document.getElementById(id);
  const hide = el => { if(el) el.style.setProperty('display','none','important'); };

  async function apply(){
    let a;
    try{ a = await access(); }
    catch(e){ alert('Cannot open the app: ' + e.message + '\nAsk the Super User to check your account.'); await supa.auth.signOut(); return; }
    $('roleText').textContent = ROLES[a.role] + (a.grp ? ' · ' + GROUPS[a.grp] : '');
    if(a.role === 'admin') hide(document.querySelector('nav.tabs button[data-tab="dashboard"]'));
    if(a.role !== 'super'){
      const box = document.querySelector('#panel-settings .fu-settings');
      hide(box); hide(box.previousElementSibling); hide(box.nextElementSibling);
    } else usersCard();
    if(a.role === 'head'){
      ['ageGroupInput','bulkAgeGroup','editAgeGroupInput'].forEach(id=>{
        const el = $(id); if(!el) return;
        const lock = ()=>{ el.value = a.grp; el.disabled = true; };
        lock(); document.addEventListener('click', ()=>setTimeout(lock));
      });
    }
  }

  async function usersCard(){
    if($('usersCard')) return;
    const card = document.createElement('div');
    card.className = 'x-card'; card.id = 'usersCard';
    card.innerHTML = '<h3>Users</h3><p>First create the login in Supabase &gt; Authentication &gt; Users, then give that email a role here.</p>'
      + '<div class="x-row"><label>Email<input type="email" id="uEmail"></label><label>Role<select id="uRole">'
      + '<option value="admin">Church Admin</option>' + Object.entries(GROUPS).map(([v,t])=>'<option value="'+v+'">'+t+' Ministry Head</option>').join('')
      + '</select></label><button type="button" class="primary" id="uSave">Save user</button></div><div id="uList"></div>';
    $('panel-settings').append(card);
    const list = async ()=>{
      const { data, error } = await supa.from('app_users').select('email,role,grp').order('email');
      $('uList').innerHTML = error ? 'Could not load users.' : data.map(u=>'<p>' + escapeHtml(u.email) + ' · ' + ROLES[u.role]
        + (u.grp ? ' (' + GROUPS[u.grp] + ')' : '') + (u.role === 'super' ? '' : ' <button type="button" class="ghost" data-del="' + escapeHtml(u.email) + '">Remove</button>') + '</p>').join('');
    };
    $('uSave').addEventListener('click', async ()=>{
      const email = $('uEmail').value.trim().toLowerCase(), v = $('uRole').value;
      if(!email) return;
      const { error } = await supa.from('app_users').upsert({ email, role: v === 'admin' ? 'admin' : 'head', grp: v === 'admin' ? null : v });
      if(error) alert('Could not save: ' + error.message); else { $('uEmail').value = ''; list(); }
    });
    $('uList').addEventListener('click', async e=>{
      const email = e.target.dataset.del;
      if(!email || !confirm('Remove access for ' + email + '?')) return;
      const { error } = await supa.from('app_users').delete().eq('email', email);
      if(error) alert('Could not remove: ' + error.message); else list();
    });
    list();
  }

  supa.auth.onAuthStateChange((event, session)=>{
    if(event === 'SIGNED_OUT') location.reload(); // drop the previous user's data from the screen
    else if(session) setTimeout(()=>{ cached = null; apply(); });
  });
})();
