import { useState, useCallback, useRef, useEffect } from 'react';

// ═══════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════
type Grid = number[][];
type Piece = number[][];
type Pos = { r: number; c: number };
type Screen = 'menu' | 'game' | 'over';

interface DragState {
  pieceIdx: number;
  piece: Piece;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  offsetX: number;
  offsetY: number;
  active: boolean;
}

interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

// ═══════════════════════════════════════════
// COLOR THEMES
// ═══════════════════════════════════════════
const THEMES = [
  {
    name: 'Космос',
    icon: '🌌',
    bg1: '#0f0c29', bg2: '#302b63', bg3: '#24243e',
    accent: '#a78bfa',
    colors: ['#8b5cf6','#6366f1','#3b82f6','#06b6d4','#14b8a6','#22c55e','#eab308','#f97316','#ef4444','#ec4899','#d946ef','#f472b6'],
  },
  {
    name: 'Океан',
    icon: '🌊',
    bg1: '#0c1445', bg2: '#1a3a5c', bg3: '#0d2137',
    accent: '#38bdf8',
    colors: ['#0ea5e9','#06b6d4','#14b8a6','#22d3ee','#38bdf8','#7dd3fc','#2dd4bf','#34d399','#4ade80','#a3e635','#facc15','#fb923c'],
  },
  {
    name: 'Закат',
    icon: '🌅',
    bg1: '#1a0a2e', bg2: '#4a1942', bg3: '#2d1b4e',
    accent: '#fb923c',
    colors: ['#f97316','#ef4444','#f43f5e','#ec4899','#d946ef','#a855f7','#f59e0b','#fbbf24','#fb7185','#e879f9','#c084fc','#f472b6'],
  },
  {
    name: 'Лес',
    icon: '🌲',
    bg1: '#0a1f0a', bg2: '#1a3a1a', bg3: '#0f2b0f',
    accent: '#4ade80',
    colors: ['#22c55e','#16a34a','#15803d','#4ade80','#a3e635','#84cc16','#65a30d','#14b8a6','#2dd4bf','#fbbf24','#f59e0b','#34d399'],
  },
  {
    name: 'Вулкан',
    icon: '🌋',
    bg1: '#1a0505', bg2: '#3d0c0c', bg3: '#2a0a0a',
    accent: '#f97316',
    colors: ['#ef4444','#dc2626','#f97316','#f59e0b','#fbbf24','#fb923c','#e11d48','#f43f5e','#fb7185','#fdba74','#fcd34d','#fca5a1'],
  },
  {
    name: 'Неон',
    icon: '💜',
    bg1: '#0a0a1a', bg2: '#1a0a2e', bg3: '#0f0f2a',
    accent: '#e879f9',
    colors: ['#e879f9','#c084fc','#a855f7','#818cf8','#6366f1','#f472b6','#fb7185','#38bdf8','#22d3ee','#2dd4bf','#4ade80','#fbbf24'],
  },
];

// ═══════════════════════════════════════════
// PIECES
// ═══════════════════════════════════════════
const SHAPES: Piece[] = [
  [[1]], // dot
  [[1,1]], // 2h
  [[1],[1]], // 2v
  [[1,1,1]], // 3h
  [[1],[1],[1]], // 3v
  [[1,1,1,1]], // 4h
  [[1],[1],[1],[1]], // 4v
  [[1,1,1,1,1]], // 5h
  [[1],[1],[1],[1],[1]], // 5v
  [[1,1],[1,1]], // 2x2
  [[1,1,1],[1,1,1],[1,1,1]], // 3x3
  [[1,1],[1,0]], // L-tr
  [[1,1],[0,1]], // L-tl
  [[1,0],[1,1]], // L-br
  [[0,1],[1,1]], // L-bl
  [[1,1,1],[1,0,0]], // big-L 1
  [[1,1,1],[0,0,1]], // big-L 2
  [[1,0,0],[1,1,1]], // big-L 3
  [[0,0,1],[1,1,1]], // big-L 4
  [[1,1],[1,0],[1,0]], // big-L v1
  [[1,1],[0,1],[0,1]], // big-L v2
  [[1,0],[1,0],[1,1]], // big-L v3
  [[0,1],[0,1],[1,1]], // big-L v4
  [[1,1,1],[0,1,0]], // T
  [[0,1,0],[1,1,1]], // T-up
  [[1,0],[1,1],[1,0]], // T-right
  [[0,1],[1,1],[0,1]], // T-left
  [[1,1,0],[0,1,1]], // S
  [[0,1,1],[1,1,0]], // Z
  [[1,0],[1,1],[0,1]], // S-v
  [[0,1],[1,1],[1,0]], // Z-v
];

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════
const N = 8;
const makeGrid = (): Grid => Array.from({ length: N }, () => Array(N).fill(0));

const haptic = (type: string) => {
  try {
    const tg = (window as any).Telegram?.WebApp;
    if (!tg?.HapticFeedback) return;
    if (type === 'light') tg.HapticFeedback.impactOccurred('light');
    else if (type === 'medium') tg.HapticFeedback.impactOccurred('medium');
    else if (type === 'heavy') tg.HapticFeedback.impactOccurred('heavy');
    else if (type === 'success') tg.HapticFeedback.notificationOccurred('success');
    else if (type === 'error') tg.HapticFeedback.notificationOccurred('error');
    else if (type === 'select') tg.HapticFeedback.selectionChanged();
  } catch {}
};

function pieceCells(p: Piece): Pos[] {
  const cells: Pos[] = [];
  for (let r = 0; r < p.length; r++)
    for (let c = 0; c < p[r].length; c++)
      if (p[r][c]) cells.push({ r, c });
  return cells;
}

function canPlace(grid: Grid, piece: Piece, row: number, col: number): boolean {
  const cells = pieceCells(piece);
  for (const { r, c } of cells) {
    const nr = row + r, nc = col + c;
    if (nr < 0 || nr >= N || nc < 0 || nc >= N || grid[nr][nc] !== 0) return false;
  }
  return true;
}

function placePiece(grid: Grid, piece: Piece, row: number, col: number, colorIdx: number): Grid {
  const g = grid.map(r => [...r]);
  for (const { r, c } of pieceCells(piece)) {
    g[row + r][col + c] = colorIdx + 1;
  }
  return g;
}

function findClears(grid: Grid): { rows: number[]; cols: number[] } {
  const rows: number[] = [], cols: number[] = [];
  for (let r = 0; r < N; r++) if (grid[r].every(v => v !== 0)) rows.push(r);
  for (let c = 0; c < N; c++) if (grid.every(row => row[c] !== 0)) cols.push(c);
  return { rows, cols };
}

function clearLines(grid: Grid, rows: number[], cols: number[]): Grid {
  const g = grid.map(r => [...r]);
  for (const r of rows) for (let c = 0; c < N; c++) g[r][c] = 0;
  for (const c of cols) for (let r = 0; r < N; r++) g[r][c] = 0;
  return g;
}

function canFitAnywhere(grid: Grid, piece: Piece): boolean {
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (canPlace(grid, piece, r, c)) return true;
  return false;
}

function anyPieceFits(grid: Grid, pieces: (Piece | null)[]): boolean {
  return pieces.some(p => p && canFitAnywhere(grid, p));
}

function isBoardEmpty(grid: Grid): boolean {
  return grid.every(row => row.every(v => v === 0));
}

// Smart generation: guarantee all 3 pieces can be placed
function generateSmartPieces(grid: Grid): Piece[] {
  const small: Piece[] = [[[1]], [[1,1]], [[1],[1]], [[1,1],[1,0]], [[1,1],[0,1]]];

  for (let attempt = 0; attempt < 50; attempt++) {
    const picks = [
      SHAPES[Math.floor(Math.random() * SHAPES.length)],
      SHAPES[Math.floor(Math.random() * SHAPES.length)],
      SHAPES[Math.floor(Math.random() * SHAPES.length)],
    ];

    // Try all 6 permutations
    const perms = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]];
    let valid = false;
    for (const perm of perms) {
      let g = grid.map(r => [...r]);
      let ok = true;
      for (const pi of perm) {
        let placed = false;
        // try random positions first
        for (let t = 0; t < 40; t++) {
          const rr = Math.floor(Math.random() * N);
          const cc = Math.floor(Math.random() * N);
          if (canPlace(g, picks[pi], rr, cc)) {
            g = placePiece(g, picks[pi], rr, cc, 1);
            const { rows, cols } = findClears(g);
            if (rows.length || cols.length) g = clearLines(g, rows, cols);
            placed = true;
            break;
          }
        }
        if (!placed) {
          // exhaustive search
          for (let r = 0; r < N && !placed; r++) {
            for (let c = 0; c < N && !placed; c++) {
              if (canPlace(g, picks[pi], r, c)) {
                g = placePiece(g, picks[pi], r, c, 1);
                const { rows, cols } = findClears(g);
                if (rows.length || cols.length) g = clearLines(g, rows, cols);
                placed = true;
              }
            }
          }
        }
        if (!placed) { ok = false; break; }
      }
      if (ok) { valid = true; break; }
    }
    if (valid) return picks;
  }

  // Fallback: small pieces
  return [
    small[Math.floor(Math.random() * small.length)],
    small[Math.floor(Math.random() * small.length)],
    small[Math.floor(Math.random() * small.length)],
  ];
}

function getColorForIdx(idx: number, themeColors: string[]): string {
  if (idx <= 0) return 'transparent';
  return themeColors[(idx - 1) % themeColors.length];
}

// ═══════════════════════════════════════════
// APP COMPONENT
// ═══════════════════════════════════════════
export function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [themeIdx, setThemeIdx] = useState(0);
  const theme = THEMES[themeIdx];

  // Game state
  const [grid, setGrid] = useState<Grid>(makeGrid);
  const [pieces, setPieces] = useState<(Piece | null)[]>([null, null, null]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    try { return parseInt(localStorage.getItem('bb_best') || '0'); } catch { return 0; }
  });
  const [combo, setCombo] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(-1);
  const [ghostCells, setGhostCells] = useState<Pos[]>([]);
  const [ghostValid, setGhostValid] = useState(false);
  const [clearingCells, setClearingCells] = useState<Set<string>>(new Set());
  const [boardClearing, setBoardClearing] = useState(false);
  const [placedCells, setPlacedCells] = useState<Set<string>>(new Set());
  const [shaking, setShaking] = useState(false);
  const [floats, setFloats] = useState<FloatText[]>([]);
  const [showCombo, setShowCombo] = useState(false);
  const [themeFlash, setThemeFlash] = useState(false);
  const [showNewBest, setShowNewBest] = useState(false);
  const [particles, setParticles] = useState<{id:number;x:number;y:number;color:string;size:number}[]>([]);

  // Drag state
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dragGhost, setDragGhost] = useState<{cells: Pos[]; valid: boolean} | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const floatId = useRef(0);
  const particleId = useRef(0);
  const pieceColors = useRef<number[]>([0, 0, 0]);

  // Apply theme colors to CSS variables
  useEffect(() => {
    document.documentElement.style.setProperty('--bg1', theme.bg1);
    document.documentElement.style.setProperty('--bg2', theme.bg2);
    document.documentElement.style.setProperty('--bg3', theme.bg3);
    document.documentElement.style.setProperty('--accent', theme.accent);
    document.body.style.background = `linear-gradient(135deg, ${theme.bg1}, ${theme.bg2}, ${theme.bg3})`;
  }, [theme]);

  useEffect(() => {
    try {
      const tg = (window as any).Telegram?.WebApp;
      tg?.ready();
      tg?.expand();
    } catch {}
  }, []);

  // ═══ GAME START ═══
  const startGame = useCallback(() => {
    const g = makeGrid();
    const ps = generateSmartPieces(g);
    pieceColors.current = ps.map(() => Math.floor(Math.random() * theme.colors.length));
    setGrid(g);
    setPieces(ps);
    setScore(0);
    setCombo(0);
    setSelectedIdx(-1);
    setGhostCells([]);
    setClearingCells(new Set());
    setBoardClearing(false);
    setPlacedCells(new Set());
    setDrag(null);
    setDragGhost(null);
    setFloats([]);
    setShowCombo(false);
    setParticles([]);
    setShowNewBest(false);
    setScreen('game');
    haptic('medium');
  }, [theme]);

  // ═══ CHANGE THEME ═══
  const cycleTheme = useCallback(() => {
    setThemeIdx(i => (i + 1) % THEMES.length);
    setThemeFlash(true);
    setTimeout(() => setThemeFlash(false), 600);
    haptic('light');
  }, []);

  // ═══ ADD FLOAT TEXT ═══
  const addFloat = useCallback((x: number, y: number, text: string, color: string) => {
    const id = floatId.current++;
    setFloats(f => [...f, { id, x, y, text, color }]);
    setTimeout(() => setFloats(f => f.filter(ff => ff.id !== id)), 900);
  }, []);

  // ═══ ADD PARTICLES ═══
  const addParticles = useCallback((x: number, y: number, color: string, count: number) => {
    const ps: {id:number;x:number;y:number;color:string;size:number}[] = [];
    for (let i = 0; i < count; i++) {
      ps.push({
        id: particleId.current++,
        x: x + (Math.random() - 0.5) * 80,
        y: y + (Math.random() - 0.5) * 80,
        color,
        size: 3 + Math.random() * 6,
      });
    }
    setParticles(p => [...p, ...ps]);
    setTimeout(() => {
      setParticles(p => p.filter(pp => !ps.find(np => np.id === pp.id)));
    }, 900);
  }, []);

  // ═══ PLACE PIECE ═══
  const doPlace = useCallback((pieceIdx: number, row: number, col: number) => {
    const piece = pieces[pieceIdx];
    if (!piece) return;
    if (!canPlace(grid, piece, row, col)) {
      setShaking(true);
      haptic('error');
      setTimeout(() => setShaking(false), 400);
      return;
    }

    const cIdx = pieceColors.current[pieceIdx];
    let newGrid = placePiece(grid, piece, row, col, cIdx);

    // Mark placed cells for animation
    const placed = new Set<string>();
    for (const { r, c } of pieceCells(piece)) {
      placed.add(`${row + r},${col + c}`);
    }
    setPlacedCells(placed);
    setTimeout(() => setPlacedCells(new Set()), 350);

    haptic('medium');

    // Check clears
    const { rows, cols } = findClears(newGrid);
    const linesCleared = rows.length + cols.length;

    if (linesCleared > 0) {
      // Mark clearing cells
      const clearing = new Set<string>();
      for (const r of rows) for (let c = 0; c < N; c++) clearing.add(`${r},${c}`);
      for (const c of cols) for (let r = 0; r < N; r++) clearing.add(`${r},${c}`);
      setClearingCells(clearing);

      const newCombo = combo + 1;
      setCombo(newCombo);

      // Score: 10 per cell + line bonus + combo bonus
      const cellCount = pieceCells(piece).length;
      const clearBonus = linesCleared * 20;
      const comboBonus = newCombo > 1 ? newCombo * 15 : 0;
      const multiLineBonus = linesCleared > 1 ? linesCleared * 15 : 0;
      const totalPoints = cellCount + clearBonus + comboBonus + multiLineBonus;

      // Float text
      const gridEl = gridRef.current;
      if (gridEl) {
        const rect = gridEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 3;
        addFloat(cx, cy, `+${totalPoints}`, theme.accent);
        if (newCombo > 1) {
          setTimeout(() => addFloat(cx, cy + 35, `🔥 ×${newCombo}`, '#fbbf24'), 200);
        }
        if (linesCleared > 1) {
          setTimeout(() => addFloat(cx, cy + 70, `${linesCleared} линии!`, '#22d3ee'), 350);
        }
        // Particles on cleared cells
        const cellSize = rect.width / N;
        for (const key of clearing) {
          const [rr, cc] = key.split(',').map(Number);
          addParticles(rect.left + cc * cellSize + cellSize/2, rect.top + rr * cellSize + cellSize/2,
            getColorForIdx(newGrid[rr][cc], theme.colors), 3);
        }
      }

      setShowCombo(true);
      setTimeout(() => setShowCombo(false), 800);

      haptic('success');
      if (newCombo > 2) haptic('heavy');

      setTimeout(() => {
        const clearedGrid = clearLines(newGrid, rows, cols);
        setClearingCells(new Set());

        // Check full board clear
        if (isBoardEmpty(clearedGrid)) {
          setBoardClearing(true);
          haptic('heavy');

          // Change theme on full clear
          setThemeIdx(i => (i + 1) % THEMES.length);
          setThemeFlash(true);
          setTimeout(() => setThemeFlash(false), 600);

          const gridEl = gridRef.current;
          if (gridEl) {
            const rect = gridEl.getBoundingClientRect();
            addFloat(rect.left + rect.width/2, rect.top + rect.height/2, 'ура! +100', '#fbbf24');
            addParticles(rect.left + rect.width/2, rect.top + rect.height/2, '#fbbf24', 20);
          }

          setScore(s => {
            const ns = s + totalPoints + 100;
            if (ns > best) { setBest(ns); localStorage.setItem('bb_best', String(ns)); setShowNewBest(true); }
            return ns;
          });

          setTimeout(() => setBoardClearing(false), 800);
        } else {
          setScore(s => {
            const ns = s + totalPoints;
            if (ns > best) { setBest(ns); localStorage.setItem('bb_best', String(ns)); setShowNewBest(true); }
            return ns;
          });
        }

        setGrid(clearedGrid);

        // Update pieces
        const newPieces = [...pieces];
        newPieces[pieceIdx] = null;
        const remaining = newPieces.filter(Boolean) as Piece[];

        if (remaining.length === 0) {
          const nextPieces = generateSmartPieces(clearedGrid);
          pieceColors.current = nextPieces.map(() => Math.floor(Math.random() * theme.colors.length));
          setPieces(nextPieces);
          if (!anyPieceFits(clearedGrid, nextPieces)) {
            setTimeout(() => setScreen('over'), 400);
          }
        } else {
          setPieces(newPieces);
          if (!anyPieceFits(clearedGrid, newPieces)) {
            setTimeout(() => setScreen('over'), 400);
          }
        }
      }, 520);
    } else {
      // No lines cleared
      setCombo(0);
      const cellCount = pieceCells(piece).length;
      setScore(s => {
        const ns = s + cellCount;
        if (ns > best) { setBest(ns); localStorage.setItem('bb_best', String(ns)); setShowNewBest(true); }
        return ns;
      });

      setGrid(newGrid);

      const newPieces = [...pieces];
      newPieces[pieceIdx] = null;
      const remaining = newPieces.filter(Boolean) as Piece[];

      if (remaining.length === 0) {
        const nextPieces = generateSmartPieces(newGrid);
        pieceColors.current = nextPieces.map(() => Math.floor(Math.random() * theme.colors.length));
        setPieces(nextPieces);
        if (!anyPieceFits(newGrid, nextPieces)) {
          setTimeout(() => setScreen('over'), 400);
        }
      } else {
        setPieces(newPieces);
        if (!anyPieceFits(newGrid, newPieces)) {
          setTimeout(() => setScreen('over'), 400);
        }
      }
    }

    setSelectedIdx(-1);
    setGhostCells([]);
    setDragGhost(null);
  }, [grid, pieces, combo, best, theme, addFloat, addParticles]);

  // ═══ GHOST CALCULATION ═══
  const calcGhostForGrid = useCallback((piece: Piece, gridX: number, gridY: number) => {
    if (!gridRef.current) return null;
    const rect = gridRef.current.getBoundingClientRect();
    const cellSize = (rect.width - 8) / N; // account for padding
    const relX = gridX - rect.left - 4;
    const relY = gridY - rect.top - 4;
    const col = Math.floor(relX / cellSize);
    const row = Math.floor(relY / cellSize);

    // Center piece on cursor
    const cells = pieceCells(piece);
    const minR = Math.min(...cells.map(c => c.r));
    const maxR = Math.max(...cells.map(c => c.r));
    const minC = Math.min(...cells.map(c => c.c));
    const maxC = Math.max(...cells.map(c => c.c));
    const centerR = Math.floor((maxR - minR) / 2);
    const centerC = Math.floor((maxC - minC) / 2);
    const placeR = row - centerR;
    const placeC = col - centerC;

    const valid = canPlace(grid, piece, placeR, placeC);
    const ghostCells = cells.map(({ r, c }) => ({ r: placeR + r, c: placeC + c }))
      .filter(({ r, c }) => r >= 0 && r < N && c >= 0 && c < N);

    return { cells: ghostCells, valid, placeR, placeC };
  }, [grid]);

  // ═══ DRAG HANDLERS ═══
  const handlePiecePointerDown = useCallback((e: React.PointerEvent, idx: number) => {
    const piece = pieces[idx];
    if (!piece) return;
    e.preventDefault();

    const target = e.currentTarget as HTMLElement;
    const rect = target.getBoundingClientRect();

    setDrag({
      pieceIdx: idx,
      piece,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      active: false,
    });
    setSelectedIdx(idx);
    haptic('select');
  }, [pieces]);

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: PointerEvent) => {
      e.preventDefault();
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const moved = Math.abs(dx) > 5 || Math.abs(dy) > 5;

      setDrag(d => d ? { ...d, curX: e.clientX, curY: e.clientY, active: d.active || moved } : null);

      if (moved || drag.active) {
        // Calculate ghost position — offset piece above finger
        const ghost = calcGhostForGrid(drag.piece, e.clientX, e.clientY - 60);
        setDragGhost(ghost);
      }
    };

    const handleUp = (e: PointerEvent) => {
      if (drag.active) {
        // Was dragging — try to place
        const ghost = calcGhostForGrid(drag.piece, e.clientX, e.clientY - 60);
        if (ghost && ghost.valid) {
          doPlace(drag.pieceIdx, ghost.placeR, ghost.placeC);
        } else {
          haptic('error');
          setShaking(true);
          setTimeout(() => setShaking(false), 400);
        }
        setDrag(null);
        setDragGhost(null);
      } else {
        // Was tap — select piece
        setDrag(null);
        setDragGhost(null);
        setSelectedIdx(drag.pieceIdx);
      }
    };

    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [drag, calcGhostForGrid, doPlace]);

  // ═══ GRID TAP (for selected piece) ═══
  const handleGridTap = useCallback((row: number, col: number) => {
    if (drag?.active) return;
    if (selectedIdx < 0 || !pieces[selectedIdx]) return;

    const piece = pieces[selectedIdx]!;
    const cells = pieceCells(piece);
    const centerR = Math.floor((Math.max(...cells.map(c => c.r)) - Math.min(...cells.map(c => c.r))) / 2);
    const centerC = Math.floor((Math.max(...cells.map(c => c.c)) - Math.min(...cells.map(c => c.c))) / 2);
    const placeR = row - centerR;
    const placeC = col - centerC;

    doPlace(selectedIdx, placeR, placeC);
  }, [selectedIdx, pieces, drag, doPlace]);

  // ═══ GRID HOVER (for selected piece ghost) ═══
  const handleGridHover = useCallback((row: number, col: number) => {
    if (drag?.active) return;
    if (selectedIdx < 0 || !pieces[selectedIdx]) return;

    const piece = pieces[selectedIdx]!;
    const cells = pieceCells(piece);
    const centerR = Math.floor((Math.max(...cells.map(c => c.r)) - Math.min(...cells.map(c => c.r))) / 2);
    const centerC = Math.floor((Math.max(...cells.map(c => c.c)) - Math.min(...cells.map(c => c.c))) / 2);
    const placeR = row - centerR;
    const placeC = col - centerC;

    const valid = canPlace(grid, piece, placeR, placeC);
    const g = cells.map(({ r, c }) => ({ r: placeR + r, c: placeC + c }))
      .filter(({ r, c }) => r >= 0 && r < N && c >= 0 && c < N);
    setGhostCells(g);
    setGhostValid(valid);
  }, [selectedIdx, pieces, grid, drag]);

  // ═══════════════════════════════════════════
  // RENDER: MENU
  // ═══════════════════════════════════════════
  if (screen === 'menu') {
    return (
      <div style={{ background: `linear-gradient(135deg, ${theme.bg1}, ${theme.bg2}, ${theme.bg3})` }}
        className="w-full h-[100dvh] flex flex-col items-center justify-center relative overflow-hidden">

        {/* Floating decorative blocks */}
        {[...Array(8)].map((_, i) => (
          <div key={i} className="absolute rounded-lg opacity-10 animate-menuFloat"
            style={{
              width: 20 + Math.random() * 30,
              height: 20 + Math.random() * 30,
              background: theme.colors[i % theme.colors.length],
              left: `${10 + Math.random() * 80}%`,
              top: `${10 + Math.random() * 80}%`,
              animationDelay: `${i * 0.4}s`,
              animationDuration: `${2.5 + Math.random() * 2}s`,
            }} />
        ))}

        {/* Decorative mini grid */}
        <div className="animate-bounceIn mb-6">
          <div className="grid grid-cols-4 gap-1 p-2 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)' }}>
            {[...Array(16)].map((_, i) => (
              <div key={i} className="w-7 h-7 rounded"
                style={{
                  background: Math.random() > 0.35 ? theme.colors[i % theme.colors.length] : 'rgba(255,255,255,0.05)',
                  boxShadow: Math.random() > 0.35 ? 'inset 0 -2px 3px rgba(0,0,0,0.3), inset 0 1px 1px rgba(255,255,255,0.2)' : 'none',
                }} />
            ))}
          </div>
        </div>

        {/* Title */}
        <h1 className="text-5xl font-black tracking-tight animate-slideUp animate-glow mb-2"
          style={{ color: theme.accent }}>
          BLOCK BLAST
        </h1>

        {/* Best score */}
        {best > 0 && (
          <div className="animate-fadeIn mb-6 px-5 py-2 rounded-full"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <span className="opacity-60 text-sm"> Рекорд: </span>
            <span className="font-bold text-lg" style={{ color: theme.accent }}>{best}</span>
          </div>
        )}

        {/* Play button */}
        <button onClick={startGame}
          className="animate-slideUp px-12 py-4 rounded-2xl text-xl font-bold text-white transition-transform active:scale-95 mb-4"
          style={{
            background: `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[3]})`,
            boxShadow: `0 8px 30px ${theme.colors[0]}40`,
          }}>
           ИГРАТЬ
        </button>

        {/* Theme selector */}
        <div className="animate-fadeIn flex gap-2 mb-6">
          {THEMES.map((t, i) => (
            <button key={i} onClick={() => { setThemeIdx(i); haptic('light'); }}
              className="w-10 h-10 rounded-full flex items-center justify-center text-lg transition-transform active:scale-90"
              style={{
                background: i === themeIdx ? `linear-gradient(135deg, ${t.bg1}, ${t.bg2})` : 'rgba(255,255,255,0.06)',
                border: i === themeIdx ? `2px solid ${t.accent}` : '1px solid rgba(255,255,255,0.1)',
                transform: i === themeIdx ? 'scale(1.15)' : 'scale(1)',
              }}>
              {t.icon}
            </button>
          ))}
        </div>

        {themeFlash && <div className="theme-flash" style={{ background: theme.accent }} />}
      </div>
    );
  }

  // ═══════════════════════════════════════════
  // RENDER: GAME OVER
  // ═══════════════════════════════════════════
  if (screen === 'over') {
    const isNewBest = showNewBest;
    return (
      <div style={{ background: `linear-gradient(135deg, ${theme.bg1}, ${theme.bg2}, ${theme.bg3})` }}
        className="w-full h-[100dvh] flex flex-col items-center justify-center relative overflow-hidden">

        {/* Particles */}
        {[...Array(12)].map((_, i) => (
          <div key={i} className="absolute rounded-lg opacity-20 animate-menuFloat"
            style={{
              width: 15 + Math.random() * 25,
              height: 15 + Math.random() * 25,
              background: theme.colors[i % theme.colors.length],
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${i * 0.3}s`,
            }} />
        ))}

        <div className="animate-bounceIn text-center">
          <div className="text-6xl mb-4">💥</div>
          <h2 className="text-4xl font-black mb-2" style={{ color: theme.accent }}>КОНЕЦ ИГРЫ</h2>

          <div className="my-6 px-8 py-4 rounded-2xl"
            style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <p className="text-sm opacity-50 mb-1">Счёт</p>
            <p className="text-5xl font-black" style={{ color: theme.accent }}>{score}</p>
          </div>

          {isNewBest && (
            <div className="animate-comboFire mb-4 px-4 py-2 rounded-full inline-block"
              style={{ background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)' }}>
              <span className="text-lg">Новый рекорд!</span>
            </div>
          )}

          <div className="mb-6">
            <span className="opacity-50 text-sm">Лучший: </span>
            <span className="font-bold text-lg" style={{ color: theme.accent }}>{best}</span>
          </div>

          <div className="flex flex-col gap-3 items-center">
            <button onClick={startGame}
              className="px-10 py-3 rounded-2xl text-lg font-bold text-white transition-transform active:scale-95"
              style={{
                background: `linear-gradient(135deg, ${theme.colors[0]}, ${theme.colors[3]})`,
                boxShadow: `0 6px 25px ${theme.colors[0]}40`,
              }}>
              Играть снова
            </button>
            <button onClick={() => { setScreen('menu'); setShowNewBest(false); }}
              className="px-8 py-2 rounded-xl text-sm opacity-60 transition-transform active:scale-95"
              style={{ background: 'rgba(255,255,255,0.08)' }}>
              Меню
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════
  // RENDER: GAME
  // ═══════════════════════════════════════════
  // Build ghost set for rendering
  const ghostSet = new Set<string>();
  if (dragGhost) {
    dragGhost.cells.forEach(({ r, c }) => ghostSet.add(`${r},${c}`));
  } else {
    ghostCells.forEach(({ r, c }) => ghostSet.add(`${r},${c}`));
  }
  const isGhostValid = dragGhost ? dragGhost.valid : ghostValid;

  // Dragging piece render
  const renderDragPiece = () => {
    if (!drag?.active) return null;
    const cells = pieceCells(drag.piece);
    const rows = Math.max(...cells.map(c => c.r)) + 1;
    const cols = Math.max(...cells.map(c => c.c)) + 1;
    const cellSize = 32;
    const w = cols * (cellSize + 2);
    const h = rows * (cellSize + 2);

    return (
      <div className="dragging-piece" style={{
        left: drag.curX - w / 2,
        top: drag.curY - h - 30,
        width: w,
        height: h,
        opacity: 0.9,
      }}>
        {cells.map(({ r, c }, i) => (
          <div key={i} className="absolute rounded" style={{
            left: c * (cellSize + 2),
            top: r * (cellSize + 2),
            width: cellSize,
            height: cellSize,
            background: theme.colors[pieceColors.current[drag.pieceIdx] % theme.colors.length],
            boxShadow: `inset 0 -2px 4px rgba(0,0,0,0.3), inset 0 2px 2px rgba(255,255,255,0.2), 0 0 15px ${theme.colors[pieceColors.current[drag.pieceIdx] % theme.colors.length]}60`,
            border: '1px solid rgba(255,255,255,0.2)',
          }} />
        ))}
      </div>
    );
  };

  return (
    <div style={{ background: `linear-gradient(135deg, ${theme.bg1}, ${theme.bg2}, ${theme.bg3})` }}
      className="w-full h-[100dvh] flex flex-col items-center relative overflow-hidden"
      onPointerLeave={() => { setGhostCells([]); }}>

      {/* ═══ TOP BAR ═══ */}
      <div className="w-full max-w-md px-3 pt-2 pb-1 flex items-center justify-between animate-slideDown"
        style={{ paddingTop: 'max(8px, env(safe-area-inset-top))' }}>
        {/* Score */}
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <span className="text-xs opacity-40">Счёт</span>
            <p className="text-lg font-bold leading-tight" style={{ color: theme.accent }}>{score}</p>
          </div>
          <div className="px-3 py-1.5 rounded-xl" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)' }}>
            <span className="text-xs opacity-40">🏆</span>
            <p className="text-lg font-bold leading-tight opacity-60">{best}</p>
          </div>
        </div>

        {/* Combo */}
        {combo > 0 && (
          <div className={`combo-display px-3 py-1 rounded-full font-bold text-sm ${showCombo ? 'animate-comboFire' : ''}`}
            style={{
              background: combo > 2 ? 'rgba(251,191,36,0.2)' : 'rgba(255,255,255,0.1)',
              color: combo > 2 ? '#fbbf24' : theme.accent,
              border: `1px solid ${combo > 2 ? 'rgba(251,191,36,0.3)' : 'rgba(255,255,255,0.15)'}`,
            }}>
            🔥 ×{combo}
          </div>
        )}

        {/* Theme button */}
        <button onClick={cycleTheme}
          className="w-9 h-9 rounded-full flex items-center justify-center transition-transform active:scale-90"
          style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)' }}>
          {theme.icon}
        </button>
      </div>

      {/* ═══ GRID ═══ */}
      <div className="flex-1 flex items-center justify-center w-full px-2">
        <div ref={gridRef}
          className={`game-grid w-full max-w-[min(92vw,400px)] ${shaking ? 'animate-shake' : ''}`}
          style={{ touchAction: 'none' }}
          onPointerLeave={() => { if (!drag?.active) setGhostCells([]); }}>
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isGhost = ghostSet.has(key);
              const isClearing = clearingCells.has(key);
              const isPlaced = placedCells.has(key);
              const isBoardClear = boardClearing && cell !== 0;

              let className = 'grid-cell';
              if (cell !== 0 && !isClearing && !isBoardClear) className += ' filled';
              else if (cell === 0 && isGhost) className += isGhostValid ? ' ghost' : ' ghost-invalid';
              else if (cell === 0) className += ' empty';

              if (isClearing) className += ' clearing';
              if (isBoardClear) className += ' board-clearing';
              if (isPlaced) className += ' animate-cellPlaced';

              const bg = cell !== 0 && !isClearing && !isBoardClear
                ? getColorForIdx(cell, theme.colors)
                : isGhost && isGhostValid
                  ? `${theme.colors[selectedIdx >= 0 ? pieceColors.current[selectedIdx] % theme.colors.length : 0]}30`
                  : undefined;

              return (
                <div key={key}
                  className={className}
                  style={{
                    background: bg,
                    animationDelay: isClearing || isBoardClear ? `${(r + c) * 30}ms` : isPlaced ? `${(r + c) * 20}ms` : undefined,
                  }}
                  onPointerDown={() => handleGridTap(r, c)}
                  onPointerEnter={() => handleGridHover(r, c)}
                />
              );
            })
          )}
        </div>
      </div>

      {/* ═══ PIECE TRAY ═══ */}
      <div className="w-full max-w-md px-3 pb-3 animate-slideUp"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <div className="flex items-center justify-center gap-3">
          {pieces.map((piece, idx) => {
            if (!piece) {
              return (
                <div key={idx} className="flex-1 max-w-[28vw] aspect-square flex items-center justify-center rounded-2xl opacity-20"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.1)' }}>
                  <span className="text-2xl opacity-30">✓</span>
                </div>
              );
            }

            const cells = pieceCells(piece);
            const rows = Math.max(...cells.map(c => c.r)) + 1;
            const cols = Math.max(...cells.map(c => c.c)) + 1;
            const isSelected = selectedIdx === idx && !drag?.active;
            const isDragSource = drag?.active && drag.pieceIdx === idx;
            const canFit = canFitAnywhere(grid, piece);

            return (
              <div key={idx}
                className={`piece-in-tray flex-1 max-w-[28vw] aspect-square flex items-center justify-center rounded-2xl cursor-grab active:cursor-grabbing ${isSelected ? 'selected' : ''} ${isDragSource ? 'dragging-source' : ''}`}
                style={{
                  background: isSelected ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)',
                  border: isSelected ? `2px solid ${theme.accent}` : '1px solid rgba(255,255,255,0.08)',
                  boxShadow: isSelected ? `0 0 20px ${theme.accent}30` : 'none',
                  opacity: canFit ? 1 : 0.4,
                  touchAction: 'none',
                }}
                onPointerDown={(e) => handlePiecePointerDown(e, idx)}>
                <div className="grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${cols}, 1fr)`,
                    width: `${Math.min(cols * 18, 70)}%`,
                  }}>
                  {Array.from({ length: rows * cols }, (_, i) => {
                    const r = Math.floor(i / cols);
                    const c = i % cols;
                    const filled = r < piece.length && c < piece[r].length && piece[r][c];
                    return (
                      <div key={i}
                        className="piece-cell"
                        style={{
                          background: filled
                            ? theme.colors[pieceColors.current[idx] % theme.colors.length]
                            : 'transparent',
                          border: filled ? '1px solid rgba(255,255,255,0.15)' : 'none',
                          boxShadow: filled ? 'inset 0 -1px 2px rgba(0,0,0,0.3), inset 0 1px 1px rgba(255,255,255,0.15)' : 'none',
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ═══ FLOATING TEXTS ═══ */}
      {floats.map(f => (
        <div key={f.id} className="animate-floatUp fixed pointer-events-none z-50 font-bold text-xl"
          style={{ left: f.x, top: f.y, color: f.color, transform: 'translate(-50%, -50%)' }}>
          {f.text}
        </div>
      ))}

      {/* ═══ PARTICLES ═══ */}
      {particles.map(p => (
        <div key={p.id} className="particle" style={{
          left: p.x,
          top: p.y,
          width: p.size,
          height: p.size,
          background: p.color,
          boxShadow: `0 0 6px ${p.color}`,
        }} />
      ))}

      {/* ═══ DRAG PIECE ═══ */}
      {renderDragPiece()}

      {/* ═══ THEME FLASH ═══ */}
      {themeFlash && <div className="theme-flash" style={{ background: theme.accent }} />}
    </div>
  );
}
