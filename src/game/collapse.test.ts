import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_FEN,
  COLLAPSE_PLY,
  isBorderSquare,
  isInnerSquare,
  getAllBorderSquares,
  getCollapseCountdown,
  performBoardCollapse,
  applyCollapseMove,
  getLegalMoves,
  evaluatePositionResult,
  findKingSquare,
  isKingOnBorder,
  canColorCheckmate,
  computeMaterialSummary,
} from './collapse';
import { formatClockMs, createCustomTimeControl, computeLiveClocks } from './timeControl';

test('board geometry classifies 28 border squares and 36 inner squares', () => {
  const borders = getAllBorderSquares();
  assert.equal(borders.length, 28);
  assert.equal(isBorderSquare('a1'), true);
  assert.equal(isBorderSquare('e1'), true);
  assert.equal(isBorderSquare('h8'), true);
  assert.equal(isBorderSquare('a4'), true);
  assert.equal(isBorderSquare('b2'), false);
  assert.equal(isBorderSquare('g7'), false);
  assert.equal(isInnerSquare('b2'), true);
  assert.equal(isInnerSquare('e4'), true);
  assert.equal(isInnerSquare('g7'), true);
  assert.equal(isInnerSquare('e8'), false);
});

test('collapse countdown reports moves remaining and danger zone accurately', () => {
  const m1 = getCollapseCountdown(0, false);
  assert.equal(m1.headline, 'Move 1 of 10');
  assert.equal(m1.movesRemaining, 10);
  assert.equal(m1.isDangerZone, false);

  const m7 = getCollapseCountdown(12, false);
  assert.equal(m7.headline, 'Move 7 of 10');
  assert.equal(m7.subline, 'Board drops in 4 moves');
  assert.equal(m7.isDangerZone, false);

  const m8 = getCollapseCountdown(14, false);
  assert.equal(m8.headline, 'Move 8 of 10');
  assert.equal(m8.isDangerZone, true);

  const m10b = getCollapseCountdown(19, false);
  assert.equal(m10b.headline, 'Move 10 of 10');
  assert.equal(m10b.subline, 'Drops after this move!');
  assert.equal(m10b.isFinalMove, true);

  const done = getCollapseCountdown(20, true);
  assert.equal(done.isCollapsed, true);
  assert.equal(done.movesRemaining, 0);
});

test('both kings left on border at collapse produces a draw', () => {
  const result = performBoardCollapse(INITIAL_FEN);
  assert.equal(result.whiteKingLost, true);
  assert.equal(result.blackKingLost, true);
  assert.equal(result.isFinished, true);
  assert.equal(result.winner, 'draw');
  assert.equal(result.removedCount, 20); // 16 back-rank pieces + a2, h2, a7, h7 pawns
});

test('white king on e1 loses while black king stepped to e7 survives', () => {
  const fen = '8/4k3/8/8/8/8/8/4K3 w - - 0 11';
  const result = performBoardCollapse(fen);
  assert.equal(result.whiteKingLost, true);
  assert.equal(result.blackKingLost, false);
  assert.equal(result.isFinished, true);
  assert.equal(result.winner, 'black');
});

test('black king on e8 loses while white king stepped to e2 survives', () => {
  const fen = '4k3/8/8/8/8/8/4K3/8 w - - 0 11';
  const result = performBoardCollapse(fen);
  assert.equal(result.whiteKingLost, false);
  assert.equal(result.blackKingLost, true);
  assert.equal(result.isFinished, true);
  assert.equal(result.winner, 'white');
});

test('pawns already on rank 7 (white) or rank 2 (black) promote immediately to queens at collapse', () => {
  // White pawn on c7, Black pawn on f2, kings safe on e3/e6
  const fen = '8/2P5/4k3/8/8/4K3/5p2/8 w - - 0 11';
  const result = performBoardCollapse(fen);
  assert.equal(result.whiteKingLost, false);
  assert.equal(result.blackKingLost, false);
  assert.ok(result.promotedSquares.includes('c7'));
  assert.ok(result.promotedSquares.includes('f2'));
  assert.ok(result.fen.includes('2Q5'));
  assert.ok(result.fen.includes('5q2'));
});

test('collapse triggers exactly on ply 20 after Black 10th move', () => {
  const moves: [string, string][] = [
    ['e2', 'e4'], ['e7', 'e5'],
    ['e1', 'e2'], ['e8', 'e7'],
    ['d2', 'd3'], ['d7', 'd6'],
    ['c2', 'c3'], ['c7', 'c6'],
    ['f2', 'f3'], ['f7', 'f6'],
    ['g2', 'g3'], ['g7', 'g6'],
    ['b2', 'b3'], ['b7', 'b6'],
    ['e2', 'e3'], ['e7', 'e6'],
    ['d1', 'e2'], ['d8', 'e7'],
    ['e3', 'd2'], ['e6', 'd7'],
  ];

  let fen = INITIAL_FEN;
  let ply = 0;
  let collapsed = false;
  let lastRes;

  for (const [from, to] of moves) {
    lastRes = applyCollapseMove({ fen, ply, collapsed, from, to });
    assert.equal(lastRes.valid, true, `Move ${from}-${to} at ply ${ply} failed: ${lastRes.error}`);
    fen = lastRes.fen;
    ply = lastRes.ply;
    collapsed = lastRes.collapsed;
    if (ply < COLLAPSE_PLY) {
      assert.equal(collapsed, false);
      assert.equal(lastRes.justCollapsed, false);
    }
  }

  assert.equal(ply, 20);
  assert.equal(collapsed, true);
  assert.equal(lastRes?.justCollapsed, true);
  assert.equal(findKingSquare(fen, 'w'), 'd2');
  assert.equal(findKingSquare(fen, 'b'), 'd7');
  assert.equal(isKingOnBorder(fen, 'w'), false);

  // Confirm no legal move can target or originate from a border square
  const legal = getLegalMoves(fen, true);
  assert.ok(legal.length > 0);
  for (const m of legal) {
    assert.equal(isBorderSquare(m.from), false);
    assert.equal(isBorderSquare(m.to), false);
  }
});

test('early checkmate before ply 20 ends the game without collapse (fools mate)', () => {
  let state = { fen: INITIAL_FEN, ply: 0, collapsed: false };
  const seq: [string, string][] = [
    ['f2', 'f3'], ['e7', 'e5'],
    ['g2', 'g4'], ['d8', 'h4'],
  ];
  let last;
  for (const [from, to] of seq) {
    last = applyCollapseMove({ ...state, from, to });
    assert.equal(last.valid, true);
    state = { fen: last.fen, ply: last.ply, collapsed: last.collapsed };
  }
  assert.equal(last?.status, 'finished');
  assert.equal(last?.winner, 'black');
  assert.equal(last?.reason, 'Checkmate');
  assert.equal(last?.collapsed, false);
});

test('white pawn reaching rank 7 after collapse promotes to chosen piece', () => {
  const fen = '8/4k3/2P5/8/8/4K3/8/8 w - - 0 12';
  const res = applyCollapseMove({
    fen,
    ply: 22,
    collapsed: true,
    from: 'c6',
    to: 'c7',
    promotion: 'q',
  });
  assert.equal(res.valid, true);
  assert.equal(res.isPromotion, true);
  assert.ok(res.san.includes('=Q'));
  assert.ok(res.fen.includes('2Q1k3'));
});

test('black pawn reaching rank 2 after collapse promotes to knight', () => {
  const fen = '8/4k3/8/8/8/2p1K3/8/8 b - - 0 12';
  const res = applyCollapseMove({
    fen,
    ply: 23,
    collapsed: true,
    from: 'c3',
    to: 'c2',
    promotion: 'n',
  });
  assert.equal(res.valid, true);
  assert.equal(res.isPromotion, true);
  assert.ok(res.san.includes('=N'));
  assert.ok(res.fen.includes('2n5'));
});

test('border moves are rejected after collapse and castling is disabled', () => {
  const fen = '8/8/4k3/8/8/8/4K2R/8 w K - 0 12';
  const borderAttempt = applyCollapseMove({
    fen,
    ply: 22,
    collapsed: true,
    from: 'e2',
    to: 'e1',
  });
  assert.equal(borderAttempt.valid, false);
  const rookOnBorder = applyCollapseMove({
    fen,
    ply: 22,
    collapsed: true,
    from: 'h2',
    to: 'g2',
  });
  assert.equal(rookOnBorder.valid, false);
});

test('post-collapse stalemate on inner 6x6 board is detected', () => {
  // Black king on g7, white queen on f5, white king on e6 — Wait: make sure no escape square on inner board
  // Black king on g7, white king on f5, white queen on e6 -> black has no inner legal moves and is not in check!
  // Check squares around g7 (inner only): f7 (attacked by Q e6), g6 (attacked by Q e6), f6 (attacked by Q e6 & K f5).
  const fen = '8/6k1/4Q3/5K2/8/8/8/8 b - - 0 15';
  const res = evaluatePositionResult(fen, true);
  assert.equal(res.isFinished, true);
  assert.equal(res.winner, 'draw');
  assert.equal(res.reason, 'Stalemate');
});

test('post-collapse checkmate on inner 6x6 board is detected', () => {
  // Black king on g7, white queen on g6, white king on f5 -> checkmate on 6x6 (can't flee to h7/h8/g8!)
  const fen = '8/6k1/6Q1/5K2/8/8/8/8 b - - 0 15';
  const res = evaluatePositionResult(fen, true);
  assert.equal(res.isFinished, true);
  assert.equal(res.winner, 'white');
  assert.equal(res.reason, 'Checkmate');
});

test('time control formatting, custom clamping, live clocks, and timeout material check', () => {
  assert.equal(formatClockMs(600_000), '10:00');
  assert.equal(formatClockMs(5_400), '0:05.4');
  assert.equal(formatClockMs(0), '0:00.0');

  const custom = createCustomTimeControl(250, 90);
  assert.equal(custom.baseMs, 180 * 60_000);
  assert.equal(custom.incrementMs, 60_000);
  assert.equal(custom.label, '180 | 60');

  const clocks = computeLiveClocks({
    whiteMs: 60_000,
    blackMs: 60_000,
    turn: 'b',
    ply: 1,
    status: 'active',
    lastMoveAtMs: 1000,
    nowMs: 62_000,
    timeControl: { baseMs: 60_000, incrementMs: 0, label: '1 min' },
  });
  assert.equal(clocks.whiteMs, 60_000);
  assert.equal(clocks.blackMs, 0);
  assert.equal(clocks.timedOutColor, 'black');

  // Lone bishop cannot mate
  assert.equal(canColorCheckmate('8/4k3/8/8/3B4/4K3/8/8 w - - 0 12', 'w'), false);
  // Rook can mate
  assert.equal(canColorCheckmate('8/4k3/8/8/3R4/4K3/8/8 w - - 0 12', 'w'), true);
});

test('material summary tracks captures and skips collapse drop', () => {
  const f0 = INITIAL_FEN;
  const f1 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const f2 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  const f3 = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
  const summary = computeMaterialSummary([f0, f1, f2, f3], 3);
  assert.equal(summary.advantage, 1);
  assert.deepEqual(summary.capturedByWhite, ['p']);
  assert.deepEqual(summary.capturedByBlack, []);
});

test('standard mode plays past ply 20 with no collapse, keeps border pieces and castling', () => {
  const moves: [string, string][] = [
    ['e2', 'e4'], ['e7', 'e5'],
    ['g1', 'f3'], ['b8', 'c6'],
    ['f1', 'c4'], ['g8', 'f6'],
    ['e1', 'g1'], ['f8', 'c5'], // White castles kingside onto border square g1
    ['d2', 'd3'], ['e8', 'g8'], // Black castles kingside onto border square g8
    ['c2', 'c3'], ['d7', 'd6'],
    ['a2', 'a4'], ['a7', 'a6'],
    ['h2', 'h3'], ['h7', 'h6'],
    ['b2', 'b4'], ['c5', 'a7'],
    ['b1', 'd2'], ['c8', 'e6'],
    ['c4', 'e6'], ['f7', 'e6'], // Plies 21-22 still active on 8x8
  ];

  let fen = INITIAL_FEN;
  let ply = 0;
  let collapsed = false;
  const fens = [INITIAL_FEN];
  let lastRes;

  for (const [from, to] of moves) {
    lastRes = applyCollapseMove({ fen, ply, collapsed, from, to, variant: 'standard' });
    assert.equal(lastRes.valid, true, `Standard move ${from}-${to} at ply ${ply} failed: ${lastRes.error}`);
    assert.equal(lastRes.collapsed, false);
    assert.equal(lastRes.justCollapsed, false);
    assert.equal(lastRes.removedOnCollapse, 0);
    fen = lastRes.fen;
    ply = lastRes.ply;
    collapsed = lastRes.collapsed;
    fens.push(fen);
  }

  assert.equal(ply, 22);
  assert.equal(lastRes?.status, 'active');
  assert.equal(findKingSquare(fen, 'w'), 'g1');
  assert.equal(findKingSquare(fen, 'b'), 'g8');

  // Verify countdown label for standard mode
  const cd = getCollapseCountdown(ply, collapsed, 'standard');
  assert.equal(cd.headline, 'Normal Chess');
  assert.equal(cd.subline, 'Move 12');
  assert.equal(cd.isCollapsed, false);
  assert.equal(cd.isDangerZone, false);

  // Verify material summary tracks captures on ply 21 and 22 in standard mode
  const summary = computeMaterialSummary(fens, ply, 'standard');
  assert.equal(summary.advantage, 0);
  assert.deepEqual(summary.capturedByWhite, ['b']);
  assert.deepEqual(summary.capturedByBlack, ['b']);
});

test('standard mode promotes only on rank 8/1, not rank 7/2', () => {
  const fen = '8/2P1k3/8/8/8/4K3/8/8 w - - 0 25';
  const res = applyCollapseMove({
    fen,
    ply: 48,
    collapsed: false,
    from: 'c7',
    to: 'c8',
    promotion: 'q',
    variant: 'standard',
  });
  assert.equal(res.valid, true);
  assert.equal(res.isPromotion, true);
  assert.ok(res.san.includes('=Q'));
  assert.ok(res.fen.includes('2Q5'));

  const rank7Fen = '8/4k3/2P5/8/8/4K3/8/8 w - - 0 25';
  const rank7Move = applyCollapseMove({
    fen: rank7Fen,
    ply: 48,
    collapsed: false,
    from: 'c6',
    to: 'c7',
    promotion: 'q',
    variant: 'standard',
  });
  assert.equal(rank7Move.valid, true);
  assert.equal(rank7Move.isPromotion, false);
  assert.ok(rank7Move.fen.includes('2P1k3'));
});

