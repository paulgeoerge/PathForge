import { CELL, algorithms, cellsBetween, createGrid, generateMaze } from './pathfinding.js';

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const $ = (selector) => document.querySelector(selector);
const state = {
  rows: 25, cols: 45, grid: createGrid(25, 45),
  start: { row: 12, col: 5 }, end: { row: 12, col: 39 },
  tool: 'wall', drawing: false, lastPoint: null, covered: CELL.EMPTY, running: false, runId: 0,
  visited: new Set(), path: new Set(), cellWidth: 1, cellHeight: 1
};

const names = { astar: 'A*', dijkstra: 'Dijkstra', bfs: 'BFS', dfs: 'DFS' };
const traits = { astar: '启发式最优搜索', dijkstra: '加权最短路径', bfs: '无权最少步数', dfs: '不保证最短' };
const speedDelays = { 1: 55, 2: 24, 3: 8, 4: 1 };

function cellKey(p) { return `${p.row},${p.col}`; }
function isPoint(p, q) { return p.row === q.row && p.col === q.col; }

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.cellWidth = rect.width / state.cols;
  state.cellHeight = rect.height / state.rows;
  draw();
}

function drawMarker(point, label, color) {
  const x = point.col * state.cellWidth + state.cellWidth / 2;
  const y = point.row * state.cellHeight + state.cellHeight / 2;
  const radius = Math.min(state.cellWidth, state.cellHeight) * .34;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.max(8, radius * 1.45)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y + .5);
}

function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);
  for (let row = 0; row < state.rows; row++) {
    for (let col = 0; col < state.cols; col++) {
      const key = `${row},${col}`;
      let color = '#fbfaf5';
      if (state.grid[row][col] === CELL.WALL) color = '#303a39';
      else if (state.grid[row][col] === CELL.WEIGHT) color = '#f3c34c';
      if (state.visited.has(key)) color = '#9cd8d1';
      if (state.path.has(key)) color = '#ff8b62';
      ctx.fillStyle = color;
      ctx.fillRect(col * state.cellWidth, row * state.cellHeight, state.cellWidth + .3, state.cellHeight + .3);
      ctx.strokeStyle = 'rgba(88,100,96,.13)'; ctx.lineWidth = .5;
      ctx.strokeRect(col * state.cellWidth, row * state.cellHeight, state.cellWidth, state.cellHeight);
      if (state.grid[row][col] === CELL.WEIGHT) {
        ctx.fillStyle = 'rgba(87,66,14,.42)';
        ctx.beginPath(); ctx.arc((col + .5) * state.cellWidth, (row + .5) * state.cellHeight, Math.min(state.cellWidth, state.cellHeight) * .10, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  drawMarker(state.start, 'S', '#2d9a70');
  drawMarker(state.end, 'G', '#ee5c36');
}

function pointFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    row: Math.max(0, Math.min(state.rows - 1, Math.floor((event.clientY - rect.top) / state.cellHeight))),
    col: Math.max(0, Math.min(state.cols - 1, Math.floor((event.clientX - rect.left) / state.cellWidth)))
  };
}

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll('.tool').forEach((button) => {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active', active); button.setAttribute('aria-pressed', active);
  });
}

// 移动起点或终点。拖动途中经过的格子要还原，只清空最后停下的那一格。
function moveEndpoint(name, point) {
  const other = name === 'start' ? state.end : state.start;
  const old = state[name];
  if (isPoint(point, other) || isPoint(point, old)) return;
  state.grid[old.row][old.col] = state.covered;
  state.covered = state.grid[point.row][point.col];
  state.grid[point.row][point.col] = CELL.EMPTY;
  state[name] = point;
}

function paint(point) {
  if (state.running) return;
  prepareMapChange();
  if (state.tool === 'start' || state.tool === 'end') moveEndpoint(state.tool, point);
  else {
    const cell = state.tool === 'wall' ? CELL.WALL : state.tool === 'weight' ? CELL.WEIGHT : CELL.EMPTY;
    // 指针移动快时，两次事件之间会跨过若干格，需要补齐。
    for (const p of cellsBetween(state.lastPoint ?? point, point)) {
      if (!isPoint(p, state.start) && !isPoint(p, state.end)) state.grid[p.row][p.col] = cell;
    }
  }
  state.lastPoint = point;
  draw();
}

function setStatus(text, running = false) {
  $('#status').textContent = text;
  $('.status-dot').classList.toggle('running', running);
}

function clearTrace(redraw = true) {
  state.runId++;
  state.running = false;
  state.visited.clear(); state.path.clear();
  $('#run').textContent = '▶ 开始寻路';
  resetMetrics(); setStatus('等待实验');
  if (redraw) draw();
}

function prepareMapChange() {
  clearTrace(false);
  $('#comparison-note').textContent = '地图已改动，上表是改动前的结果，请重新对比。';
}

function resetMetrics() {
  $('#metric-result').textContent = '—';
  for (const name of ['visited', 'steps', 'cost']) $(`#metric-${name}`).textContent = '0';
  $('#metric-time').textContent = '0 ms';
}

function showMetrics(result, elapsed) {
  $('#metric-result').textContent = result.found ? '已找到' : '无路径';
  $('#metric-visited').textContent = result.visited.length;
  $('#metric-steps').textContent = result.steps;
  $('#metric-cost').textContent = result.cost;
  $('#metric-time').textContent = `${elapsed.toFixed(2)} ms`;
}

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function runSelected() {
  if (state.running) { clearTrace(); return; }
  clearTrace(false);
  const runId = state.runId;
  const algorithmName = $('#algorithm').value;
  const started = performance.now();
  const result = algorithms[algorithmName](state.grid, state.start, state.end);
  const elapsed = performance.now() - started;
  state.running = true;
  $('#run').textContent = '■ 停止动画';
  setStatus(`${names[algorithmName]} 正在搜索`, true);
  // 每步重新读取，动画途中拖动滑块也能立即生效。
  const currentDelay = () => speedDelays[$('#speed').value];
  for (let i = 0; i < result.visited.length; i++) {
    if (runId !== state.runId) return;
    const point = result.visited[i];
    if (!isPoint(point, state.start) && !isPoint(point, state.end)) state.visited.add(cellKey(point));
    const delay = currentDelay();
    if (delay > 1 || i % 4 === 0) { draw(); await sleep(delay); }
  }
  for (const point of result.path) {
    if (runId !== state.runId) return;
    if (!isPoint(point, state.start) && !isPoint(point, state.end)) state.path.add(cellKey(point));
    draw(); await sleep(Math.max(8, currentDelay() * 1.4));
  }
  if (runId !== state.runId) return;
  showMetrics(result, elapsed);
  setStatus(result.found ? `${names[algorithmName]} 完成` : '未找到可行路径');
  finishRun();
}

function finishRun() { state.running = false; $('#run').textContent = '▶ 开始寻路'; $('.status-dot').classList.remove('running'); }

function compareAll() {
  clearTrace();
  const body = $('#comparison-body'); body.innerHTML = '';
  const records = Object.entries(algorithms).map(([id, algorithm]) => {
    const started = performance.now();
    const result = algorithm(state.grid, state.start, state.end);
    return { id, ...result, elapsed: performance.now() - started };
  });
  const successful = records.filter((r) => r.found);
  const minCost = successful.length ? Math.min(...successful.map((r) => r.cost)) : Infinity;
  for (const r of records) {
    const tr = document.createElement('tr');
    if (r.found && r.cost === minCost) tr.className = 'winner';
    tr.innerHTML = `<td>${names[r.id]}</td><td class="${r.found ? 'tag-ok' : 'tag-no'}">${r.found ? '✓ 找到' : '× 无路径'}</td><td>${r.visited.length}</td><td>${r.steps}</td><td>${r.cost}</td><td>${r.elapsed.toFixed(3)} ms</td><td>${traits[r.id]}</td>`;
    body.appendChild(tr);
  }
  $('#comparison-note').textContent = successful.length ? `本次实验的最低路径代价为 ${minCost}。橙色算法获得了最低代价；注意单次耗时会受设备与浏览器状态影响。` : '当前地图中四种算法均无法到达终点，请修改墙壁后重试。';
  $('#comparison-card').hidden = false;
  $('#comparison-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function placeEndpointsAfterMaze() {
  state.start = { row: 1, col: 1 };
  let target = { row: state.rows - 2, col: state.cols - 2 };
  if (state.grid[target.row][target.col] === CELL.WALL) {
    for (let r = state.rows - 2; r > 0; r--) for (let c = state.cols - 2; c > 0; c--) if (state.grid[r][c] !== CELL.WALL) { target = { row: r, col: c }; r = 0; break; }
  }
  state.end = target;
}

canvas.addEventListener('pointerdown', (event) => { if (event.button !== 0) return; state.drawing = true; state.lastPoint = null; state.covered = CELL.EMPTY; canvas.setPointerCapture(event.pointerId); paint(pointFromEvent(event)); });
canvas.addEventListener('pointermove', (event) => { if (state.drawing) paint(pointFromEvent(event)); });
canvas.addEventListener('pointerup', () => { state.drawing = false; });
canvas.addEventListener('pointercancel', () => { state.drawing = false; });
document.querySelectorAll('.tool').forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));
$('#run').addEventListener('click', runSelected);
$('#compare').addEventListener('click', compareAll);
$('#clear-path').addEventListener('click', () => clearTrace());
$('#clear-grid').addEventListener('click', () => { prepareMapChange(); state.grid = createGrid(state.rows, state.cols); draw(); setStatus('地图已清空'); });
$('#maze').addEventListener('click', () => { prepareMapChange(); state.grid = generateMaze(state.rows, state.cols); placeEndpointsAfterMaze(); draw(); setStatus('随机迷宫已生成'); });
$('#weights').addEventListener('click', () => {
  prepareMapChange();
  for (let row = 0; row < state.rows; row++) for (let col = 0; col < state.cols; col++) {
    const point = { row, col };
    if (state.grid[row][col] !== CELL.WALL && !isPoint(point, state.start) && !isPoint(point, state.end) && Math.random() < .13) state.grid[row][col] = CELL.WEIGHT;
  }
  draw(); setStatus('已加入随机权重');
});
$('#speed').addEventListener('input', (event) => { $('#speed-value').textContent = ['', '慢速', '较慢', '中速', '极速'][event.target.value]; });
window.addEventListener('keydown', (event) => { const shortcuts = { w: 'wall', q: 'weight', e: 'erase' }; if (shortcuts[event.key.toLowerCase()] && !event.ctrlKey) setTool(shortcuts[event.key.toLowerCase()]); });
window.addEventListener('resize', resizeCanvas);

$('#grid-size').textContent = `${state.cols} × ${state.rows} GRID`;
resizeCanvas();
