document.addEventListener('DOMContentLoaded', () => {
  const GITHUB_URL = 'https://raw.githubusercontent.com/jpsafran/daily-STOICH-data/main/puzzles.json';
  const today = new Date();
  const dateKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const fallback = { date:'2026-05-7', startWord:'GUMBO', endWord:'rock', solution:['BEIGNET','LOUISIANA','TEXAS','ARKANSAS','CITY'] };
  let puzzle = fallback;
  let selected = Array(5).fill('');
  let activeIndex = null;
  let guesses = 0;
  let status = 'playing';

  const $ = id => document.getElementById(id);

  function shuffleSeeded(words, seed) {
    const result = [...words];
    let n = seed.split('').reduce((sum,c)=>sum+c.charCodeAt(0),0) || 1;
    for(let i=result.length-1;i>0;i--){n=(n*9301+49297)%233280;const j=Math.floor((n/233280)*(i+1));[result[i],result[j]]=[result[j],result[i]];}
    return result;
  }

  function seededIndex(seed, length) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) % length;
  }

  async function loadPuzzle() {
    const dailyCacheKey = `stoich-daily-puzzle-${dateKey}`;
    const cached = localStorage.getItem(dailyCacheKey);
    if (cached) {
      try { puzzle = JSON.parse(cached); }
      catch(e) { puzzle = fallback; }
    } else {
      try {
        const response = await fetch(GITHUB_URL, {cache:'no-store'});
        if(!response.ok) throw new Error('Puzzle fetch failed');
        const data = await response.json();
        const list = (data.puzzles || []).filter(item => item.solution && item.solution.length === 5);
        if (list.length) {
          puzzle = list[seededIndex(dateKey, list.length)];
          localStorage.setItem('stoich-github-bank', JSON.stringify(data.puzzles || []));
        } else {
          puzzle = fallback;
        }
      } catch(error) {
        const cachedBank = localStorage.getItem('stoich-github-bank');
        if (cachedBank) {
          try {
            const list = JSON.parse(cachedBank).filter(item => item.solution && item.solution.length === 5);
            if (list.length) puzzle = list[seededIndex(dateKey, list.length)];
          } catch(e) {}
        }
      }
      localStorage.setItem(dailyCacheKey, JSON.stringify(puzzle));
    }

    puzzle.choices = shuffleSeeded(puzzle.solution, `${dateKey}-${puzzle.startWord}-${puzzle.endWord}`);
    initializeGame();
  }

  function initializeGame() {
    $('startWord').textContent = puzzle.startWord;
    $('endWord').textContent = puzzle.endWord;
    $('welcomeDate').textContent = today.toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
    $('wordGrid').innerHTML = puzzle.choices.map(word => `<button data-word="${word}">${word}</button>`).join('');

    document.querySelectorAll('.word-grid button').forEach(button => {
      button.addEventListener('click', () => {
        if(status !== 'playing') return;
        const word = button.dataset.word;
        const used = selected.indexOf(word);
        if (used !== -1) {
          selected[used] = '';
          if (activeIndex === used) activeIndex = null;
        } else {
          let target = activeIndex;
          if (target === null || selected[target]) target = selected.findIndex(value => !value);
          if (target !== -1) {
            selected[target] = word;
            activeIndex = target;
          }
        }
        renderBoard();
      });
    });

    document.querySelectorAll('[data-index]').forEach(cell => {
      cell.addEventListener('click', () => {
        if(status !== 'playing') return;
        const index = Number(cell.dataset.index);
        if (selected[index]) selected[index] = '';
        activeIndex = index;
        renderBoard();
      });
    });

    renderBoard();
    fitAllText();
  }

  function nextIndex() { return selected.findIndex(word=>!word); }

  function renderBoard() {
    document.querySelectorAll('[data-index]').forEach(cell => {
      const index = Number(cell.dataset.index);
      const word = selected[index];
      cell.textContent = word || '?';
      cell.classList.toggle('filled', !!word);
      cell.classList.toggle('highlight', status === 'playing' && (activeIndex === index || (activeIndex === null && index === nextIndex())));
      cell.classList.remove('correct','wrong');
    });
    document.querySelectorAll('.word-grid button').forEach(button => {
      button.classList.toggle('selected', selected.includes(button.dataset.word));
    });
    fitAllText();
  }

  function showToast(message) {
    const toast=$('toast'); toast.textContent=message; toast.classList.add('show');
    clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove('show'),2400);
  }

  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }

  $('checkButton').addEventListener('click', () => {
    if(status !== 'playing') return;
    if(selected.some(word=>!word)) { showToast('Please fill all five positions'); return; }
    guesses++;
    const correct = selected.every((word,index)=>word===puzzle.solution[index]);
    if(correct) {
      status='won';
      document.querySelectorAll('[data-index]').forEach((cell,i)=>setTimeout(()=>cell.classList.add('correct'),i*500));
      document.querySelector('.board-grid').classList.add('win-pulse');
      showToast(`Solved in ${guesses} ${guesses===1?'guess':'guesses'}!`);
      updateStats(true);
      showResults(false);
    } else if(guesses>=5) {
      status='lost';
      puzzle.solution.forEach((word,i)=>{ const cell=document.querySelector(`[data-index="${i}"]`); cell.textContent=word; cell.classList.add('wrong'); });
      showToast('Better luck next time');
      updateStats(false);
      showResults(true);
    } else {
      showToast(`${5-guesses} tries left`);
    }
  });

  function showResults(showAnswerButton) {
    $('resultActions').hidden=false;
    $('checkButton').style.display='none';
    $('showAnswers').hidden=!showAnswerButton;
  }

  function updateStats(won) {
    const stats=JSON.parse(localStorage.getItem('stoich-stats')||'{"played":0,"won":0,"streak":0,"best":0}');
    stats.played++;
    if(won){ stats.won++; stats.streak++; stats.best=Math.max(stats.best||0,guesses); } else stats.streak=0;
    localStorage.setItem('stoich-stats',JSON.stringify(stats));
  }
  function renderStats(){
    const stats=JSON.parse(localStorage.getItem('stoich-stats')||'{"played":0,"won":0,"streak":0,"best":0}');
    $('statPlayed').textContent=stats.played; $('statWon').textContent=stats.won; $('statStreak').textContent=stats.streak; $('statBest').textContent=stats.best||'—';
  }

  $('howButton').addEventListener('click',()=>openModal('howModal'));
  $('closeHow').addEventListener('click',()=>closeModal('howModal'));
  $('statsButton').addEventListener('click',()=>{renderStats();openModal('statsModal')});
  $('closeStats').addEventListener('click',()=>closeModal('statsModal'));
  $('seeTutorial').addEventListener('click',()=>{closeModal('welcomeModal');openModal('howModal')});
  $('continueWelcome').addEventListener('click',()=>{closeModal('welcomeModal');setTimeout(fitAllText,50)});
  document.querySelectorAll('.modal-dimmer:not(#welcomeModal)').forEach(modal=>modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open')}));

  $('showAnswers').addEventListener('click',()=>{
    puzzle.solution.forEach((word,i)=>{const cell=document.querySelector(`[data-index="${i}"]`);cell.textContent=word;cell.classList.add('correct');});
  });

  const tutorial={solution:['TAILS','COIN','INVENT','CRAFT','AIR'],choices:['COIN','AIR','INVENT','TAILS','CRAFT'],step:0,used:new Set(),grid:Array(5).fill('')};
  const messages=[
    "Let's learn STOICH with an example! We start with 'HEADS'. Your first step is to find a related word. Think: What's the opposite of 'HEADS' on a coin? Tap 'TAILS'!",
    "For the first word in a new column, it should describe the relationship between the last two words. 'COIN' is the best choice because 'HEADS' and 'TAILS' are sides of a COIN.",
    "Next, we find a word that goes with 'COIN'. Besides money, 'to coin' means to create something new. Which word shares this meaning? Tap 'INVENT'.",
    "Nice! Here, we are looking for the word connecting 'COIN' and 'INVENT'. Think about their shared meaning of making or creating. Tap 'CRAFT'.",
    "Last step! Our final word should relate to 'CRAFT', and this relationship should be explained by the word 'PLANE'. Here, 'AIR' + 'CRAFT' = 'PLANE'."
  ];

  function renderTutorial(){
    $('tutorialHintText').textContent=tutorial.step<5?messages[tutorial.step]:"You did it! Remember the pattern: find a related word, then a word that links the last two. You have 5 tries to get it right! Ready for today's challenge?";
    tutorial.grid.forEach((word,i)=>{const cell=$('tutorialIndex'+i);if(cell){cell.textContent=word||'?';cell.classList.toggle('filled',!!word);cell.classList.toggle('highlight',i===tutorial.step&&!word);}});
    $('tutorialChoices').innerHTML=tutorial.choices.map(word=>`<button data-tutorial-word="${word}" class="${tutorial.used.has(word)?'used':''}" ${tutorial.used.has(word)?'disabled':''}>${word}</button>`).join('');
    document.querySelectorAll('[data-tutorial-word]').forEach(button=>button.addEventListener('click',()=>{
      const word=button.dataset.tutorialWord;
      if(word===tutorial.solution[tutorial.step]){
        tutorial.grid[tutorial.step]=word;tutorial.used.add(word);tutorial.step++;
        if(tutorial.step===5){document.querySelectorAll('.tutorial-cell').forEach(cell=>{if(!cell.classList.contains('fixed'))cell.classList.add('filled')});}
        renderTutorial();
      } else showToast(`Try again — ${word} does not fit this step`);
    }));
    fitAllText();
  }
  renderTutorial();

  function fitText(element, maximum = 14) {
    if (!element) return;
    element.style.fontSize = '';
    let size = maximum;
    const length = (element.textContent || '').trim().length;
    if (length > 8) size = Math.min(size, 8 * size / length);
    element.style.fontSize = size + 'px';
  }

  function fitAllText() {
    document.querySelectorAll('.word-cell,.word-grid button,.tutorial-cell,.tutorial-choices button').forEach(element => {
      if (element.clientWidth > 0) fitText(element, element.matches('.word-grid button') ? 16 : 14);
    });
  }

  loadPuzzle();
  openModal('welcomeModal');
  window.addEventListener('resize', fitAllText);
});
