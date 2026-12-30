/* Turn the check-in camera on and off */
(function(){
  const row = document.createElement('div');
  row.className = 'x-row';
  row.innerHTML = '<button type="button" class="ghost" id="cameraToggleBtn">Turn camera off</button>';
  document.getElementById('panel-checkin').prepend(row);
  const btn = document.getElementById('cameraToggleBtn');

  const showOff = ()=>{ stopCheckinCamera(); clearCheckinOverlay(); setCheckinStatus(false, 'Camera is off'); };

  // Changing tabs, camera or resolution must not switch it back on.
  const start = window.startCheckinCamera;
  window.startCheckinCamera = async function(deviceId){
    if(state.cameraOff){ showOff(); return; }
    await start(deviceId);
    if(state.cameraOff) showOff(); // turned off while it was still starting
  };

  btn.addEventListener('click', async ()=>{
    state.cameraOff = !state.cameraOff;
    btn.textContent = state.cameraOff ? 'Turn camera on' : 'Turn camera off';
    if(state.cameraOff){ stopScanLoop(); showOff(); return; }
    setCheckinStatus(false, 'Starting camera…');
    await ensureCheckinCamera();
    startScanLoop();
  });
})();
