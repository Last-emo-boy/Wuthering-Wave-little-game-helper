// Constants
const W = 10; // width
const H = 8;  // height
const COLORS = [0,1,2,3,4];

function colorName(n){
  switch(n){
    case 0: return '黑色';
    case 1: return '蓝色';
    case 2: return '红色';
    case 3: return '黄色';
    case 4: return '绿色';
    default: return String(n);
  }
}

// State
let currentPaint = 1;
let board = Array.from({length: H}, () => Array.from({length: W}, () => 3)); // default fill 3 (yellow)
let solution = null; // {steps: [{x,y,newColor}], pathBoards: [...]} if found

// DOM
const boardEl = document.getElementById('board');
const axisTopEl = document.getElementById('axisTop');
const axisBottomEl = document.getElementById('axisBottom');
const axisLeftEl = document.getElementById('axisLeft');
const axisRightEl = document.getElementById('axisRight');
const resultEl = document.getElementById('result');
const targetColorEl = document.getElementById('targetColor');
const maxStepsEl = document.getElementById('maxSteps');
const solveBtn = document.getElementById('solveBtn');
const stepPlayBtn = document.getElementById('stepPlayBtn');
const clearBtn = document.getElementById('clearBtn');
const sampleBtn = document.getElementById('sampleBtn');
const stopBtn = document.getElementById('stopBtn');
const boardText = document.getElementById('boardText');
const importBtn = document.getElementById('importBtn');
const exportBtn = document.getElementById('exportBtn');
const progressEl = document.getElementById('progress');

// Build grid
function renderBoard(){
  boardEl.innerHTML = '';
  for(let i=0;i<H;i++){
    for(let j=0;j<W;j++){
      const div = document.createElement('div');
      div.className = 'cell';
      div.dataset.color = String(board[i][j]);
      div.tabIndex = 0;
      div.title = `行 row=${i+1}, 列 col=${j+1}，颜色=${colorName(board[i][j])}(${board[i][j]})`;
      div.addEventListener('click', () => {
        board[i][j] = currentPaint;
        div.dataset.color = String(currentPaint);
        div.title = `行 row=${i+1}, 列 col=${j+1}，颜色=${colorName(currentPaint)}(${currentPaint})`;
        solution = null;
        updateResult(null);
        stepPlayBtn.disabled = true;
      });
      boardEl.appendChild(div);
    }
  }
  renderAxes();
}

function renderAxes(){
  if(axisTopEl){ axisTopEl.innerHTML = Array.from({length:W}, (_,j)=>`<span class="tick">${j+1}</span>`).join(''); }
  if(axisBottomEl){ axisBottomEl.innerHTML = Array.from({length:W}, (_,j)=>`<span class="tick">${j+1}</span>`).join(''); }
  if(axisLeftEl){ axisLeftEl.innerHTML = Array.from({length:H}, (_,i)=>`<span class="tick">${i+1}</span>`).join(''); }
  if(axisRightEl){ axisRightEl.innerHTML = Array.from({length:H}, (_,i)=>`<span class="tick">${i+1}</span>`).join(''); }
}

function setPaletteActive(color){
  document.querySelectorAll('.swatch').forEach(b=>b.classList.remove('active'));
  const btn = document.querySelector(`.swatch[data-color="${color}"]`);
  if(btn) btn.classList.add('active');
}

function initPalette(){
  document.querySelectorAll('.swatch').forEach(btn => {
    btn.addEventListener('click', () => {
      currentPaint = Number(btn.dataset.color);
      setPaletteActive(currentPaint);
    })
  });
  setPaletteActive(currentPaint);
}

function clearBoard(){
  for(let i=0;i<H;i++) for(let j=0;j<W;j++) board[i][j] = 3;
  renderBoard();
}

function loadSample(){
  const sample = `
3 2 1 1 3 3 3 3 3 3
3 2 2 3 3 3 3 3 3 3
3 1 3 3 1 4 4 1 1 3
3 1 3 3 4 3 3 3 4 3
3 2 3 3 1 3 3 3 4 3
3 4 1 1 4 3 2 2 1 3
3 3 3 3 3 3 2 3 3 3
3 3 4 4 4 2 1 3 3 3
`.trim();
  boardText.value = sample;
  importFromText();
}

function boardToText(){
  return board.map(row => row.join(' ')).join('\n');
}

function importFromText(){
  const txt = boardText.value.trim();
  const lines = txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length !== H){
    alert(`需要 ${H} 行，每行 ${W} 个数字`);
    return;
  }
  const b = Array.from({length:H},()=>Array(W).fill(0));
  for(let i=0;i<H;i++){
    const nums = lines[i].split(/\s+/).map(Number);
    if(nums.length !== W || nums.some(x => !Number.isFinite(x) || x<0 || x>4)){
      alert(`第 ${i+1} 行需要 ${W} 个 0~4 的数字`);
      return;
    }
    for(let j=0;j<W;j++) b[i][j] = nums[j];
  }
  board = b;
  renderBoard();
  solution = null; updateResult(null); stepPlayBtn.disabled = true;
}

function exportToText(){
  boardText.value = boardToText();
}

// Solver utils
function serialize(b){
  const buf = new Array(H*W);
  let k=0;
  for(let i=0;i<H;i++){
    const row = b[i];
    for(let j=0;j<W;j++) buf[k++] = String.fromCharCode(48 + row[j]);
  }
  return buf.join('');
}
function deserialize(s){
  const b = Array.from({length:H},()=>Array(W).fill(0));
  let k = 0;
  for(let i=0;i<H;i++) for(let j=0;j<W;j++,k++) b[i][j] = Number(s[k]);
  return b;
}

// Find connected components for color in {1..4}, ignoring 0 (blocked)
function getComponents(b){
  const vis = Array.from({length:H},()=>Array(W).fill(false));
  const comps = []; // each: {cells:[[i,j]], color, neighborColors:Set}
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for(let i=0;i<H;i++){
    for(let j=0;j<W;j++){
      const c = b[i][j];
      if(c===0 || vis[i][j]) continue;
      vis[i][j] = true;
      const cells = [[i,j]];
      const stack = [[i,j]];
      const neighborColors = new Set();
      while(stack.length){
        const [x,y] = stack.pop();
        for(const [dx,dy] of dirs){
          const nx=x+dx, ny=y+dy;
          if(nx<0||nx>=H||ny<0||ny>=W) continue;
          if(b[nx][ny]===c && !vis[nx][ny]){ vis[nx][ny]=true; stack.push([nx,ny]); cells.push([nx,ny]); }
          else if(b[nx][ny]!==c && b[nx][ny]!==0){ neighborColors.add(b[nx][ny]); }
        }
      }
      comps.push({cells, color:c, neighborColors});
    }
  }
  return comps;
}

function allNonBlockedAre(b, target){
  for(let i=0;i<H;i++) for(let j=0;j<W;j++){
    const c = b[i][j];
    if(c!==0 && c!==target) return false;
  }
  return true;
}

function applyRecolor(b, cells, fromColor, toColor){
  if(fromColor===toColor) return b;
  const nb = b.map(row=>row.slice());
  for(const [x,y] of cells){
    if(nb[x][y]===fromColor) nb[x][y]=toColor;
  }
  return nb;
}

// BFS over component recolors; state is the 10x8 board string; actions: {x,y,newColor}
function solveBFS(startBoard, target, maxSteps){
  if(allNonBlockedAre(startBoard, target)) return {steps: [], pathBoards: [startBoard]};
  const start = serialize(startBoard);
  const q = [{s:start, d:0}];
  const parent = new Map(); // s -> {prev, action}
  parent.set(start, null);
  const seen = new Set([start]);

  while(q.length){
    const {s, d} = q.shift();
    if(d>maxSteps) continue; // safety
    const b = deserialize(s);
    if(allNonBlockedAre(b, target)){
      // reconstruct
      const steps = [];
      const boards = [];
      let cur = s;
      while(true){
        const info = parent.get(cur);
        boards.push(deserialize(cur));
        if(!info) break;
        steps.push(info.action);
        cur = info.prev;
      }
      steps.reverse();
      boards.reverse();
      return {steps, pathBoards: boards};
    }
    if(d===maxSteps) continue;

    // enumerate actions by components to reduce branching
    const comps = getComponents(b);
    for(const comp of comps){
      const from = comp.color;
      for(const newC of [1,2,3,4]){
        if(newC===from) continue;
        const nb = applyRecolor(b, comp.cells, from, newC);
        const ns = serialize(nb);
        if(!seen.has(ns)){
          seen.add(ns);
          q.push({s:ns, d:d+1});
          // use a representative cell as (x,y)
          const [x,y] = comp.cells[0];
          parent.set(ns, {prev: s, action: {x, y, newColor:newC}});
        }
      }
    }
  }
  return null; // no solution within maxSteps
}

function updateResult(res){
  if(!res){
    resultEl.textContent = '';
    return;
  }
  if(res.steps.length===0){
    resultEl.innerHTML = '<span class="step">已是目标状态，无需操作</span>';
  }else{
    const items = res.steps.map((op,i)=>{
      const cname = colorName(op.newColor);
      return `<span class=\"step\">#${i+1}: 行 ${op.x+1}，列 ${op.y+1} → ${cname} (${op.newColor})</span>`;
    }).join('');
    resultEl.innerHTML = `<div>步数：${res.steps.length}</div>${items}`;
  }
}

// Playback
let playTimer = null;
function playSolution(){
  if(!solution || solution.steps.length===0){
    // show path boards even if 0
    if(solution && solution.pathBoards && solution.pathBoards.length){
      board = solution.pathBoards[solution.pathBoards.length-1].map(r=>r.slice());
      renderBoard();
    }
    return;
  }
  const boards = solution.pathBoards;
  let idx = 0;
  stepPlayBtn.disabled = true;
  playTimer && clearInterval(playTimer);
  playTimer = setInterval(()=>{
    if(idx>=boards.length){
      clearInterval(playTimer); playTimer=null; stepPlayBtn.disabled=false; return;
    }
    board = boards[idx].map(r=>r.slice());
    renderBoard();
    idx++;
  }, 500);
}

// Wire buttons
let solverWorker = null;
let usingChunked = false;
let chunkTimer = null;
let chunkCancel = false;
function ensureWorker(){
  if(solverWorker) return solverWorker;
  try{
    solverWorker = new Worker('./solver.worker.js', {type:'module'});
  }catch(e){
    // fallback classic
  try{ solverWorker = new Worker('./solver.worker.js'); }
  catch(e2){ solverWorker = null; }
  }
  return solverWorker;
}

function setSolvingUI(solving){
  solveBtn.disabled = solving;
  stopBtn.disabled = !solving;
  stepPlayBtn.disabled = solving || !solution;
  progressEl.textContent = solving ? '正在搜索…' : '';
}

function stopSolving(){
  if(solverWorker){
    solverWorker.terminate();
    solverWorker = null;
  }
  if(usingChunked){
    chunkCancel = true;
    if(chunkTimer){ clearTimeout(chunkTimer); chunkTimer = null; }
    usingChunked = false;
  }
  setSolvingUI(false);
}

solveBtn.addEventListener('click', () => {
  const target = Number(targetColorEl.value);
  const maxSteps = Math.max(1, Math.min(8, Number(maxStepsEl.value)||4));
  maxStepsEl.value = String(maxSteps);
  // start worker
  solution = null; updateResult(null);
  setSolvingUI(true);

  let worker = null;
  try{ worker = ensureWorker(); }catch(e){ worker = null; }

  if(worker){
    worker.onerror = (err) => {
      // fallback to chunked
      try{ solverWorker && solverWorker.terminate(); }catch(_){/* noop */}
      solverWorker = null;
      runSolveChunked(target, maxSteps);
    };
    worker.onmessage = (e) => {
      const {type} = e.data||{};
      if(type === 'progress'){
        const {expansions, depth, queue} = e.data;
        progressEl.textContent = `进度：扩展=${expansions}，深度=${depth}，队列=${queue}`;
      }else if(type === 'done'){
        const {solution:sol} = e.data;
        solution = sol;
        if(sol){
          updateResult(sol);
          stepPlayBtn.disabled = false;
          progressEl.textContent = '完成。';
        }else{
          resultEl.innerHTML = '<span class="step">在规定步数内无解</span>';
          stepPlayBtn.disabled = true;
          progressEl.textContent = '完成（无解）。';
        }
        // reset worker for next run
        try{ solverWorker && solverWorker.terminate(); }catch(_){/* noop */}
        solverWorker = null;
        setSolvingUI(false);
      }
    };
    try{ worker.postMessage({cmd:'solve', board, target, maxSteps}); }
    catch(e){
      // posting failed, fallback
      try{ solverWorker && solverWorker.terminate(); }catch(_){/* noop */}
      solverWorker = null;
      runSolveChunked(target, maxSteps);
    }
  }else{
    runSolveChunked(target, maxSteps);
  }
});

stopBtn.addEventListener('click', stopSolving);

stepPlayBtn.addEventListener('click', playSolution);
clearBtn.addEventListener('click', () => { clearBoard(); solution=null; updateResult(null); stepPlayBtn.disabled=true; });
sampleBtn.addEventListener('click', loadSample);
importBtn.addEventListener('click', importFromText);
exportBtn.addEventListener('click', exportToText);

// Chunked BFS fallback on main thread with progress
function runSolveChunked(target, maxSteps){
  usingChunked = true;
  chunkCancel = false;
  progressEl.textContent = '正在搜索…';

  // init BFS state
  const startBoard = board.map(r=>r.slice());
  if(allNonBlockedAre(startBoard, target)){
    solution = {steps: [], pathBoards: [startBoard]};
    updateResult(solution);
    stepPlayBtn.disabled = false;
    progressEl.textContent = '完成。';
    setSolvingUI(false);
    usingChunked = false;
    return;
  }
  const start = serialize(startBoard);
  const q = [{s:start, d:0}];
  const parentPrev = new Map();
  const parentAct = new Map();
  parentPrev.set(start, null);
  const seen = new Set([start]);
  let expansions = 0;
  let qi = 0;

  const distinctColors = (b) => {
    const set = new Set();
    for(let i=0;i<H;i++) for(let j=0;j<W;j++){ const c=b[i][j]; if(c!==0) set.add(c); }
    return set;
  };

  const step = () => {
    if(chunkCancel){ return; }
    // process N nodes per tick
    const BUDGET = 100; // adjust for UI smoothness
    let processed = 0;
    while(qi < q.length && processed < BUDGET){
      const {s, d} = q[qi++];
      processed++;
      expansions++;
      if(expansions % 1000 === 0){
        progressEl.textContent = `进度：扩展=${expansions}，深度≈${d}，队列=${q.length-qi}`;
      }
      const b = deserialize(s);
      // heuristic prune
      const colors = distinctColors(b);
      colors.delete(target);
      if(d + colors.size > maxSteps){
        continue;
      }
      if(allNonBlockedAre(b, target)){
        // reconstruct
        const steps = [];
        const boards = [];
        let cur = s;
        while(true){
          boards.push(deserialize(cur));
          const prev = parentPrev.get(cur);
          if(prev === null) break;
          steps.push(parentAct.get(cur));
          cur = prev;
        }
        steps.reverse();
        boards.reverse();
        solution = {steps, pathBoards: boards};
        updateResult(solution);
        stepPlayBtn.disabled = false;
        progressEl.textContent = '完成。';
        setSolvingUI(false);
        usingChunked = false;
        return;
      }
      if(d < maxSteps){
        const comps = getComponents(b);
        for(const comp of comps){
          const from = comp.color;
          const candidates = new Set(comp.neighborColors);
          candidates.add(target);
          for(const newC of candidates){
            if(newC===from) continue;
            const nb = applyRecolor(b, comp.cells, from, newC);
            const ns = serialize(nb);
            if(!seen.has(ns)){
              seen.add(ns);
              q.push({s:ns, d:d+1});
              const [x,y] = comp.cells[0];
              parentPrev.set(ns, s);
              parentAct.set(ns, {x, y, newColor:newC});
            }
          }
        }
      }
    }
    if(qi < q.length && !chunkCancel){
      chunkTimer = setTimeout(step, 0);
    }else if(qi >= q.length){
      // no solution
      solution = null;
      resultEl.innerHTML = '<span class="step">在规定步数内无解</span>';
      stepPlayBtn.disabled = true;
      progressEl.textContent = '完成（无解）。';
      setSolvingUI(false);
      usingChunked = false;
    }
  };
  step();
}

// Initialize
renderBoard();
initPalette();
// preload sample in textarea for convenience
boardText.value = `
3 2 1 1 3 3 3 3 3 3
3 2 2 3 3 3 3 3 3 3
3 1 3 3 1 4 4 1 1 3
3 1 3 3 4 3 3 3 4 3
3 2 3 3 1 3 3 3 4 3
3 4 1 1 4 3 2 2 1 3
3 3 3 3 3 3 2 3 3 3
3 3 4 4 4 2 1 3 3 3
`.trim();
