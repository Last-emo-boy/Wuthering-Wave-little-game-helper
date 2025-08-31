// Web Worker: BFS solver with progress updates
const W = 10;
const H = 8;

function serialize(b){
  // Efficiently build 80-char string of digits '0'..'4'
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
function allNonBlockedAre(b, target){
  for(let i=0;i<H;i++) for(let j=0;j<W;j++){
    const c = b[i][j];
    if(c!==0 && c!==target) return false;
  }
  return true;
}
function getComponents(b){
  const vis = Array.from({length:H},()=>Array(W).fill(false));
  const comps = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  for(let i=0;i<H;i++){
    for(let j=0;j<W;j++){
      const c = b[i][j];
      if(c===0 || vis[i][j]) continue;
      vis[i][j] = true;
      const cells = [[i,j]];
      const nq = [[i,j]];
      const neighborColors = new Set();
      while(nq.length){
        const [x,y] = nq.pop();
        for(const [dx,dy] of dirs){
          const nx=x+dx, ny=y+dy;
          if(nx<0||nx>=H||ny<0||ny>=W) continue;
          if(b[nx][ny]===c && !vis[nx][ny]){ vis[nx][ny]=true; nq.push([nx,ny]); cells.push([nx,ny]); }
          else if(b[nx][ny]!==c && b[nx][ny]!==0){ neighborColors.add(b[nx][ny]); }
        }
      }
      comps.push({cells, color:c, neighborColors});
    }
  }
  return comps;
}
function applyRecolor(b, cells, fromColor, toColor){
  if(fromColor===toColor) return b;
  const nb = b.map(row=>row.slice());
  for(const [x,y] of cells){
    if(nb[x][y]===fromColor) nb[x][y]=toColor;
  }
  return nb;
}

self.onmessage = function(e){
  const {cmd, board, target, maxSteps} = e.data||{};
  if(cmd !== 'solve') return;
  const startBoard = board;
  if(allNonBlockedAre(startBoard, target)){
    self.postMessage({type:'done', solution: {steps: [], pathBoards: [startBoard]}});
    return;
  }
  const start = serialize(startBoard);
  const q = [{s:start, d:0}];
  const parentPrev = new Map(); // state -> prevState
  const parentAct = new Map();  // state -> action {x,y,newColor}
  parentPrev.set(start, null);
  const seen = new Set([start]);

  let expansions = 0;
  const printInterval = 2000;

  let qi = 0;
  const distinctColors = (b) => {
    const set = new Set();
    for(let i=0;i<H;i++) for(let j=0;j<W;j++){ const c=b[i][j]; if(c!==0) set.add(c); }
    return set;
  };

  while(qi < q.length){
    const {s, d} = q[qi++];
    expansions++;
    if(expansions % printInterval === 0){
      self.postMessage({type:'progress', expansions, depth:d, queue:q.length});
    }
    const b = deserialize(s);
    // heuristic prune: distinct non-target colors must be <= remaining steps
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
      self.postMessage({type:'done', solution: {steps, pathBoards: boards}});
      return;
    }
    if(d===maxSteps) continue;

    const comps = getComponents(b);
    for(const comp of comps){
      const from = comp.color;
      // branch only to neighbor colors + target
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
  self.postMessage({type:'done', solution: null});
};
