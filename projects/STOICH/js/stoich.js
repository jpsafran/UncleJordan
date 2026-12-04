document.addEventListener('DOMContentLoaded', () => {
  const puzzles = window.STOICH_PUZZLES || [];
  const today = new Date();
  const dateKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const dayNumber = Math.floor(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000);
  const puzzle = puzzles[(dayNumber % puzzles.length + puzzles.length) % puzzles.length] || puzzles[0];
  let selected = Array(5).fill('');
  let attempts = 0;
  let finished = false;

  const progressKey = `stoich-progress-${dateKey}`;
  const saved = JSON.parse(localStorage.getItem(progressKey) || 'null');
  if (saved) { attempts = saved.attempts || 0; finished = !!saved.finished; }

  document.getElementById('gameBoard').innerHTML = `
    <div class="date-line" id="dateLine"></div>
    <div class="chain">
      <div class="endpoint">${puzzle.start}</div>
      ${selected.map((word, i) => `<button class="slot${i===0?' next':''}" data-slot="${i}" aria-label="Word position ${i+1}">${word || '?'}</button>`).join('')}
      <div class="endpoint">${puzzle.end}</div>
    </div>
    <p class="select-title">Select words:</p>
    <div class="choices">
      ${puzzle.choices.map(word => `<button class="choice" data-word="${word}">${word}</button>`).join('')}
    </div>
    <button class="check-button" id="checkButton">Check Answer</button>
    <div class="attempts" id="attempts"></div>
  `;

  document.getElementById('dateLine').textContent = today.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });

  function saveProgress(){
    localStorage.setItem(progressKey, JSON.stringify({ attempts, finished }));
  }

  function renderAttempts(){
    const box = document.getElementById('attempts');
    box.innerHTML = '';
    for(let i=0;i<5;i++){
      const dot=document.createElement('span');
      dot.className='attempt'+(i<attempts?' used':'')+(finished&&i===attempts-1?' correct':'');
      box.appendChild(dot);
    }
  }

  function nextEmpty(){ return selected.findIndex(word => !word); }
  function renderChain(){
    document.querySelectorAll('.slot').forEach((slot,i)=>{
      slot.textContent=selected[i] || '?';
      slot.classList.toggle('filled', !!selected[i]);
      slot.classList.toggle('next', i===nextEmpty());
    });
    document.querySelectorAll('.choice').forEach(button=>{
      button.classList.toggle('selected', selected.includes(button.dataset.word));
    });
  }

  document.querySelectorAll('.choice').forEach(button=>button.addEventListener('click',()=>{
    if(finished) return;
    const word=button.dataset.word;
    const existing=selected.indexOf(word);
    if(existing!==-1){ selected[existing]=''; }
    else { const empty=nextEmpty(); if(empty!==-1) selected[empty]=word; }
    renderChain();
  }));

  document.querySelectorAll('.slot').forEach(slot=>slot.addEventListener('click',()=>{
    if(finished) return;
    const i=Number(slot.dataset.slot);
    if(selected[i]) selected[i]='';
    renderChain();
  }));

  function showToast(message){
    const toast=document.getElementById('toast');
    toast.textContent=message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer=setTimeout(()=>toast.classList.remove('show'),2200);
  }

  document.getElementById('checkButton').addEventListener('click',()=>{
    if(finished) return;
    if(selected.some(word=>!word)){ showToast('Select all five words first'); return; }
    attempts++;
    let correct=true;
    selected.forEach((word,i)=>{ if(word!==puzzle.solution[i]) correct=false; });
    if(correct){
      finished=true;
      document.querySelectorAll('.slot').forEach(slot=>slot.style.background='#50c878');
      document.querySelectorAll('.slot').forEach((slot,i)=>setTimeout(()=>slot.classList.add('correct'),i*90));
      showToast(`Solved in ${attempts} ${attempts===1?'try':'tries'}!`);
      updateStats(true);
    } else if(attempts>=5){
      finished=true;
      puzzle.solution.forEach((word,i)=>{ const slot=document.querySelector(`[data-slot="${i}"]`); slot.textContent=word; slot.style.background='#e88888'; });
      showToast('Out of tries — here is the word path');
      updateStats(false);
    } else {
      showToast(`${5-attempts} tries left`);
    }
    saveProgress();
    renderAttempts();
  });

  function modal(id, open=true){ document.getElementById(id).classList.toggle('open', open); }
  document.getElementById('howButton').addEventListener('click',()=>modal('howModal'));
  document.getElementById('closeHow').addEventListener('click',()=>modal('howModal',false));
  document.getElementById('statsButton').addEventListener('click',()=>modal('statsModal'));
  document.getElementById('closeStats').addEventListener('click',()=>modal('statsModal',false));
  document.querySelectorAll('.modal-backdrop').forEach(backdrop=>backdrop.addEventListener('click',e=>{ if(e.target===backdrop) backdrop.classList.remove('open'); }));

  function updateStats(won){
    const stats=JSON.parse(localStorage.getItem('stoich-stats')||'{"played":0,"won":0,"streak":0,"best":0}');
    stats.played++;
    if(won){ stats.won++; stats.streak++; stats.best=Math.max(stats.best,attempts); }
    else stats.streak=0;
    localStorage.setItem('stoich-stats',JSON.stringify(stats));
  }
  function renderStats(){
    const stats=JSON.parse(localStorage.getItem('stoich-stats')||'{"played":0,"won":0,"streak":0,"best":0}');
    document.getElementById('statPlayed').textContent=stats.played;
    document.getElementById('statWon').textContent=stats.won;
    document.getElementById('statStreak').textContent=stats.streak;
    document.getElementById('statBest').textContent=stats.best || '—';
  }
  document.getElementById('statsButton').addEventListener('click',renderStats);

  const welcomeKey='stoich-welcome-seen';
  if(!localStorage.getItem(welcomeKey)) setTimeout(()=>modal('welcomeModal'),350);
  document.getElementById('startGame').addEventListener('click',()=>{ localStorage.setItem(welcomeKey,'true'); modal('welcomeModal',false); });

  renderAttempts();
  renderChain();
});
