export const CELL = Object.freeze({ EMPTY: 0, WALL: 1, WEIGHT: 5 });

const keyOf = (row, col) => `${row},${col}`;
const fromKey = (key) => key.split(',').map(Number);

export function createGrid(rows, cols, fill = CELL.EMPTY) {
  return Array.from({ length: rows }, () => Array(cols).fill(fill));
}

// 返回从 from 到 to 的连续格子（含两端），相邻两格最多斜向相差一格。
export function cellsBetween(from, to) {
  const count = Math.max(Math.abs(to.row - from.row), Math.abs(to.col - from.col), 1);
  return Array.from({ length: count + 1 }, (_, i) => ({
    row: Math.round(from.row + (to.row - from.row) * i / count),
    col: Math.round(from.col + (to.col - from.col) * i / count)
  }));
}

function validate(grid, start, end) {
  if (!Array.isArray(grid) || grid.length === 0 || !Array.isArray(grid[0])) throw new Error('网格不能为空');
  const rows = grid.length;
  const cols = grid[0].length;
  if (grid.some((row) => row.length !== cols)) throw new Error('网格必须为矩形');
  for (const point of [start, end]) {
    if (!point || point.row < 0 || point.row >= rows || point.col < 0 || point.col >= cols) throw new Error('起点或终点越界');
    if (grid[point.row][point.col] === CELL.WALL) throw new Error('起点或终点不能位于墙壁');
  }
}

function neighbors(grid, row, col) {
  const candidates = [[row - 1, col], [row, col + 1], [row + 1, col], [row, col - 1]];
  return candidates.filter(([r, c]) => r >= 0 && c >= 0 && r < grid.length && c < grid[0].length && grid[r][c] !== CELL.WALL);
}

function reconstruct(cameFrom, endKey, startKey) {
  if (endKey !== startKey && !cameFrom.has(endKey)) return [];
  const path = [];
  let current = endKey;
  while (current) {
    const [row, col] = fromKey(current);
    path.push({ row, col });
    if (current === startKey) break;
    current = cameFrom.get(current);
  }
  return path.reverse();
}

function pathCost(grid, path) {
  return path.slice(1).reduce((sum, p) => sum + (grid[p.row][p.col] === CELL.WEIGHT ? CELL.WEIGHT : 1), 0);
}

function result(grid, visited, cameFrom, startKey, endKey) {
  const path = reconstruct(cameFrom, endKey, startKey);
  return { found: path.length > 0, visited, path, steps: Math.max(0, path.length - 1), cost: pathCost(grid, path) };
}

export function bfs(grid, start, end) {
  validate(grid, start, end);
  const startKey = keyOf(start.row, start.col);
  const endKey = keyOf(end.row, end.col);
  const queue = [[start.row, start.col]];
  const seen = new Set([startKey]);
  const cameFrom = new Map();
  const visited = [];
  for (let head = 0; head < queue.length; head++) {
    const [row, col] = queue[head];
    visited.push({ row, col });
    if (keyOf(row, col) === endKey) break;
    for (const [nr, nc] of neighbors(grid, row, col)) {
      const nextKey = keyOf(nr, nc);
      if (!seen.has(nextKey)) {
        seen.add(nextKey);
        cameFrom.set(nextKey, keyOf(row, col));
        queue.push([nr, nc]);
      }
    }
  }
  return result(grid, visited, cameFrom, startKey, endKey);
}

export function dfs(grid, start, end) {
  validate(grid, start, end);
  const startKey = keyOf(start.row, start.col);
  const endKey = keyOf(end.row, end.col);
  const stack = [{ row: start.row, col: start.col, parentKey: null }];
  const seen = new Set();
  const cameFrom = new Map();
  const visited = [];
  while (stack.length) {
    const { row, col, parentKey } = stack.pop();
    const currentKey = keyOf(row, col);
    // 出栈时才标记：入栈就标记会让先入栈的邻居挡住更深的分支，访问顺序不再是深度优先。
    if (seen.has(currentKey)) continue;
    seen.add(currentKey);
    if (parentKey) cameFrom.set(currentKey, parentKey);
    visited.push({ row, col });
    if (currentKey === endKey) break;
    const nextNodes = neighbors(grid, row, col).reverse();
    for (const [nr, nc] of nextNodes) {
      if (!seen.has(keyOf(nr, nc))) stack.push({ row: nr, col: nc, parentKey: currentKey });
    }
  }
  return result(grid, visited, cameFrom, startKey, endKey);
}

class MinHeap {
  constructor() { this.items = []; }
  push(item) {
    this.items.push(item);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.items[parent].priority <= item.priority) break;
      this.items[i] = this.items[parent];
      i = parent;
    }
    this.items[i] = item;
  }
  pop() {
    if (!this.items.length) return undefined;
    const root = this.items[0];
    const last = this.items.pop();
    if (this.items.length) {
      let i = 0;
      while (true) {
        let smallest = i;
        const left = i * 2 + 1;
        const right = left + 1;
        if (left < this.items.length && this.items[left].priority < (smallest === i ? last.priority : this.items[smallest].priority)) smallest = left;
        if (right < this.items.length && this.items[right].priority < (smallest === i ? last.priority : this.items[smallest].priority)) smallest = right;
        if (smallest === i) break;
        this.items[i] = this.items[smallest];
        i = smallest;
      }
      this.items[i] = last;
    }
    return root;
  }
  get size() { return this.items.length; }
}

function informedSearch(grid, start, end, heuristic) {
  validate(grid, start, end);
  const startKey = keyOf(start.row, start.col);
  const endKey = keyOf(end.row, end.col);
  const frontier = new MinHeap();
  const distance = new Map([[startKey, 0]]);
  const cameFrom = new Map();
  const settled = new Set();
  const visited = [];
  frontier.push({ row: start.row, col: start.col, cost: 0, priority: heuristic(start, end) });
  while (frontier.size) {
    const current = frontier.pop();
    const currentKey = keyOf(current.row, current.col);
    if (settled.has(currentKey)) continue;
    settled.add(currentKey);
    visited.push({ row: current.row, col: current.col });
    if (currentKey === endKey) break;
    for (const [nr, nc] of neighbors(grid, current.row, current.col)) {
      const nextKey = keyOf(nr, nc);
      const weight = grid[nr][nc] === CELL.WEIGHT ? CELL.WEIGHT : 1;
      const nextCost = current.cost + weight;
      if (nextCost < (distance.get(nextKey) ?? Infinity)) {
        distance.set(nextKey, nextCost);
        cameFrom.set(nextKey, currentKey);
        frontier.push({ row: nr, col: nc, cost: nextCost, priority: nextCost + heuristic({ row: nr, col: nc }, end) });
      }
    }
  }
  return result(grid, visited, cameFrom, startKey, endKey);
}

export const dijkstra = (grid, start, end) => informedSearch(grid, start, end, () => 0);
export const astar = (grid, start, end) => informedSearch(grid, start, end, (a, b) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col));

export const algorithms = Object.freeze({ bfs, dfs, dijkstra, astar });

export function generateMaze(rows, cols, random = Math.random) {
  const grid = createGrid(rows, cols, CELL.WALL);
  const stack = [[1, 1]];
  grid[1][1] = CELL.EMPTY;
  while (stack.length) {
    const [row, col] = stack[stack.length - 1];
    const options = [[row - 2, col], [row, col + 2], [row + 2, col], [row, col - 2]]
      .filter(([r, c]) => r > 0 && c > 0 && r < rows - 1 && c < cols - 1 && grid[r][c] === CELL.WALL);
    if (!options.length) { stack.pop(); continue; }
    const [nr, nc] = options[Math.floor(random() * options.length)];
    grid[(row + nr) / 2][(col + nc) / 2] = CELL.EMPTY;
    grid[nr][nc] = CELL.EMPTY;
    stack.push([nr, nc]);
  }
  return grid;
}
