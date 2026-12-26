import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, astar, bfs, cellsBetween, createGrid, dfs, dijkstra, generateMaze } from '../src/pathfinding.js';

const start = { row: 0, col: 0 };
const end = { row: 2, col: 2 };

test('四种算法都能在空网格中找到路径', () => {
  const grid = createGrid(3, 3);
  for (const algorithm of [bfs, dfs, dijkstra, astar]) {
    const result = algorithm(grid, start, end);
    assert.equal(result.found, true);
    assert.deepEqual(result.path[0], start);
    assert.deepEqual(result.path.at(-1), end);
  }
});

test('BFS、Dijkstra 和 A* 在无权图中返回最短路径', () => {
  const grid = createGrid(5, 5);
  grid[1][0] = CELL.WALL;
  for (const algorithm of [bfs, dijkstra, astar]) {
    const result = algorithm(grid, { row: 0, col: 0 }, { row: 4, col: 0 });
    assert.equal(result.steps, 6);
    assert.equal(result.cost, 6);
  }
});

test('加权算法会绕开昂贵但步数更少的路线', () => {
  const grid = createGrid(3, 5);
  grid[1][1] = CELL.WEIGHT;
  grid[1][2] = CELL.WEIGHT;
  grid[1][3] = CELL.WEIGHT;
  const s = { row: 1, col: 0 };
  const e = { row: 1, col: 4 };
  assert.equal(bfs(grid, s, e).steps, 4);
  assert.equal(bfs(grid, s, e).cost, 16);
  for (const algorithm of [dijkstra, astar]) {
    const result = algorithm(grid, s, e);
    assert.equal(result.steps, 6);
    assert.equal(result.cost, 6);
  }
});

test('无法到达终点时返回 found=false 和空路径', () => {
  const grid = createGrid(3, 3);
  grid[0][1] = CELL.WALL;
  grid[1][0] = CELL.WALL;
  const result = astar(grid, start, end);
  assert.equal(result.found, false);
  assert.deepEqual(result.path, []);
  assert.equal(result.cost, 0);
});

test('起点等于终点时路径只包含该节点', () => {
  const grid = createGrid(2, 2);
  const result = dijkstra(grid, start, start);
  assert.equal(result.found, true);
  assert.equal(result.steps, 0);
  assert.equal(result.cost, 0);
});

// 独立的递归 DFS，邻居顺序同样是上、右、下、左。
function recursiveDfs(grid, s, e) {
  const seen = new Set();
  const visited = [];
  const walk = (row, col, path) => {
    if (row < 0 || col < 0 || row >= grid.length || col >= grid[0].length) return null;
    if (grid[row][col] === CELL.WALL || seen.has(`${row},${col}`)) return null;
    seen.add(`${row},${col}`);
    visited.push({ row, col });
    const here = [...path, { row, col }];
    if (row === e.row && col === e.col) return here;
    return walk(row - 1, col, here) ?? walk(row, col + 1, here) ?? walk(row + 1, col, here) ?? walk(row, col - 1, here);
  };
  const path = walk(s.row, s.col, []) ?? [];
  return { visited, path };
}

test('DFS 的访问顺序和路径与递归写法一致', () => {
  const walled = createGrid(6, 7);
  for (const [row, col] of [[0, 3], [1, 1], [2, 4], [3, 2], [4, 5], [5, 1]]) walled[row][col] = CELL.WALL;
  const blocked = createGrid(5, 5);
  for (let row = 0; row < 5; row++) blocked[row][3] = CELL.WALL;
  const cases = [
    [createGrid(3, 3), { row: 1, col: 1 }, { row: 1, col: 0 }],
    [walled, { row: 2, col: 2 }, { row: 5, col: 0 }],
    [blocked, { row: 2, col: 1 }, { row: 2, col: 4 }]
  ];
  for (const [grid, s, e] of cases) {
    const { visited, path } = dfs(grid, s, e);
    assert.deepEqual({ visited, path }, recursiveDfs(grid, s, e));
  }
});

test('快速拖动时补齐的格子连续且包含两端', () => {
  for (const [from, to] of [[[2, 2], [22, 42]], [[9, 5], [0, 5]], [[3, 8], [4, 1]], [[6, 6], [6, 6]]]) {
    const a = { row: from[0], col: from[1] };
    const b = { row: to[0], col: to[1] };
    const cells = cellsBetween(a, b);
    assert.deepEqual(cells[0], a);
    assert.deepEqual(cells.at(-1), b);
    for (let i = 1; i < cells.length; i++) {
      assert.ok(Math.abs(cells[i].row - cells[i - 1].row) <= 1 && Math.abs(cells[i].col - cells[i - 1].col) <= 1);
    }
  }
});

test('迷宫生成器保持指定尺寸且起始格可通行', () => {
  const grid = generateMaze(11, 15, () => 0);
  assert.equal(grid.length, 11);
  assert.equal(grid[0].length, 15);
  assert.equal(grid[1][1], CELL.EMPTY);
  assert.ok(grid.flat().some((cell) => cell === CELL.WALL));
});

test('非法输入会给出清晰错误', () => {
  assert.throws(() => bfs([], start, end), /网格不能为空/);
  assert.throws(() => bfs(createGrid(2, 2), start, { row: 5, col: 5 }), /越界/);
});
