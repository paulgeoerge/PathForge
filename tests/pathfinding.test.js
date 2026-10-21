import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, astar, bfs, createGrid, dfs, dijkstra, generateMaze } from '../src/pathfinding.js';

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
