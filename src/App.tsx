import { useState, useEffect, useRef, useCallback } from 'react';

// ============ TYPES ============
type Direction = { x: number; y: number };
type Point = { x: number; y: number };
type Difficulty = 'easy' | 'normal' | 'hard';
type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

// ============ CONSTANTS ============
const DIFFICULTIES: Record<Difficulty, { speed: number; label: string }> = {
  easy: { speed: 140, label: 'Легко' },
  normal: { speed: 95, label: 'Нормально' },
  hard: { speed: 60, label: 'Сложно' },
};

const GRID_SIZE = 20;

// ============ MAIN COMPONENT ============
export default function App() {
  const [gameState, setGameState] = useState<GameState>('menu');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('snakeHighScore');
    return saved ? parseInt(saved) : 0;
  });
  const [isNewRecord, setIsNewRecord] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const snakeRef = useRef<Point[]>([]);
  const directionRef = useRef<Direction>({ x: 1, y: 0 });
  const nextDirectionRef = useRef<Direction>({ x: 1, y: 0 });
  const foodRef = useRef<Point>({ x: 10, y: 10 });
  const scoreRef = useRef(0);
  const gameStateRef = useRef<GameState>('menu');
  const foodAnimRef = useRef(0);
  const cellSizeRef = useRef(25);
  const gridCountRef = useRef(GRID_SIZE);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Keep refs in sync
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  // ============ CANVAS SIZING ============
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isMobile = window.innerWidth <= 600;
    const cellSize = isMobile ? 18 : 25;
    cellSizeRef.current = cellSize;

    const maxSize = isMobile ? Math.min(window.innerWidth - 48, 380) : 500;
    const gridCount = Math.floor(maxSize / cellSize);
    gridCountRef.current = gridCount;

    canvas.width = gridCount * cellSize;
    canvas.height = gridCount * cellSize;
  }, []);

  // ============ GAME LOGIC ============
  const spawnFood = useCallback(() => {
    const gridCount = gridCountRef.current;
    let newFood: Point;
    do {
      newFood = {
        x: Math.floor(Math.random() * gridCount),
        y: Math.floor(Math.random() * gridCount),
      };
    } while (snakeRef.current.some(seg => seg.x === newFood.x && seg.y === newFood.y));
    foodRef.current = newFood;
  }, []);

  const startGame = useCallback(() => {
    const gridCount = gridCountRef.current;
    const startX = Math.floor(gridCount / 2);
    const startY = Math.floor(gridCount / 2);

    snakeRef.current = [
      { x: startX, y: startY },
      { x: startX - 1, y: startY },
      { x: startX - 2, y: startY },
    ];
    directionRef.current = { x: 1, y: 0 };
    nextDirectionRef.current = { x: 1, y: 0 };
    scoreRef.current = 0;
    setScore(0);
    setIsNewRecord(false);

    spawnFood();
    setGameState('playing');
  }, [spawnFood]);

  const endGame = useCallback(() => {
    if (gameLoopRef.current) {
      clearInterval(gameLoopRef.current);
      gameLoopRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    const finalScore = scoreRef.current;
    let newRecord = false;

    if (finalScore > highScore) {
      setHighScore(finalScore);
      localStorage.setItem('snakeHighScore', finalScore.toString());
      newRecord = true;
    }

    setIsNewRecord(newRecord);
    setGameState('gameover');
  }, [highScore]);

  const update = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;

    directionRef.current = { ...nextDirectionRef.current };

    const head: Point = {
      x: snakeRef.current[0].x + directionRef.current.x,
      y: snakeRef.current[0].y + directionRef.current.y,
    };

    const gridCount = gridCountRef.current;

    // Wall collision
    if (head.x < 0 || head.x >= gridCount || head.y < 0 || head.y >= gridCount) {
      endGame();
      return;
    }

    // Self collision
    for (const seg of snakeRef.current) {
      if (seg.x === head.x && seg.y === head.y) {
        endGame();
        return;
      }
    }

    snakeRef.current = [head, ...snakeRef.current];

    // Food collision
    if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
      scoreRef.current += 10;
      setScore(scoreRef.current);
      spawnFood();
    } else {
      snakeRef.current.pop();
    }
  }, [endGame, spawnFood]);

  // ============ RENDERING ============
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellSize = cellSizeRef.current;
    const gridCount = gridCountRef.current;

    // Clear
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.4)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= gridCount; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(canvas.width, i * cellSize);
      ctx.stroke();
    }

    // Food
    foodAnimRef.current += 0.05;
    const pulse = 1 + Math.sin(foodAnimRef.current) * 0.1;
    const foodSize = (cellSize - 4) * pulse;
    const foodOffset = (cellSize - foodSize) / 2;
    const fx = foodRef.current.x * cellSize + foodOffset;
    const fy = foodRef.current.y * cellSize + foodOffset;

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(fx + foodSize / 2, fy + foodSize / 2, foodSize / 2, 0, Math.PI * 2);
    ctx.fill();

    // Food shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(fx + foodSize * 0.35, fy + foodSize * 0.35, foodSize * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Stem
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(fx + foodSize / 2, fy + 2);
    ctx.lineTo(fx + foodSize / 2 + 2, fy - 2);
    ctx.stroke();

    // Snake
    const snake = snakeRef.current;
    const len = snake.length;
    const dir = directionRef.current;

    snake.forEach((segment, index) => {
      const sx = segment.x * cellSize;
      const sy = segment.y * cellSize;
      const padding = 1;

      const progress = index / len;
      const r = Math.round(16 + progress * 20);
      const g = Math.round(185 - progress * 60);
      const b = Math.round(129 - progress * 40);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;

      if (index === 0) {
        // Head
        const radius = cellSize * 0.35;
        roundRect(ctx, sx + padding, sy + padding, cellSize - padding * 2, cellSize - padding * 2, radius);
        ctx.fill();

        // Eyes
        const eyeSize = cellSize * 0.14;
        let e1x: number, e1y: number, e2x: number, e2y: number;

        if (dir.x === 1) {
          e1x = sx + cellSize * 0.65; e1y = sy + cellSize * 0.3;
          e2x = sx + cellSize * 0.65; e2y = sy + cellSize * 0.7;
        } else if (dir.x === -1) {
          e1x = sx + cellSize * 0.35; e1y = sy + cellSize * 0.3;
          e2x = sx + cellSize * 0.35; e2y = sy + cellSize * 0.7;
        } else if (dir.y === -1) {
          e1x = sx + cellSize * 0.3; e1y = sy + cellSize * 0.35;
          e2x = sx + cellSize * 0.7; e2y = sy + cellSize * 0.35;
        } else {
          e1x = sx + cellSize * 0.3; e1y = sy + cellSize * 0.65;
          e2x = sx + cellSize * 0.7; e2y = sy + cellSize * 0.65;
        }

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(e1x, e1y, eyeSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(e2x, e2y, eyeSize, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(e1x + dir.x * 1.5, e1y + dir.y * 1.5, eyeSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(e2x + dir.x * 1.5, e2y + dir.y * 1.5, eyeSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const radius = cellSize * 0.25;
        roundRect(ctx, sx + padding + 1, sy + padding + 1, cellSize - (padding + 1) * 2, cellSize - (padding + 1) * 2, radius);
        ctx.fill();
      }
    });
  }, []);

  // ============ GAME LOOP ============
  useEffect(() => {
    if (gameState === 'playing') {
      const speed = DIFFICULTIES[difficulty].speed;
      gameLoopRef.current = window.setInterval(update, speed);
      animFrameRef.current = requestAnimationFrame(function loop() {
        draw();
        animFrameRef.current = requestAnimationFrame(loop);
      });
    }

    return () => {
      if (gameLoopRef.current) {
        clearInterval(gameLoopRef.current);
        gameLoopRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [gameState, difficulty, update, draw]);

  // ============ RESIZE ============
  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  // ============ KEYBOARD CONTROLS ============
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const dir = directionRef.current;

      switch (e.key) {
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          if (dir.y !== 1) nextDirectionRef.current = { x: 0, y: -1 };
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          if (dir.y !== -1) nextDirectionRef.current = { x: 0, y: 1 };
          break;
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          if (dir.x !== 1) nextDirectionRef.current = { x: -1, y: 0 };
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          if (dir.x !== -1) nextDirectionRef.current = { x: 1, y: 0 };
          break;
        case ' ':
          e.preventDefault();
          if (gameStateRef.current === 'playing') {
            setGameState('paused');
          } else if (gameStateRef.current === 'paused') {
            setGameState('playing');
          }
          break;
        case 'r':
        case 'R':
          if (gameStateRef.current === 'playing' || gameStateRef.current === 'paused') {
            startGame();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [startGame]);

  // ============ TOUCH/SWIPE CONTROLS ============
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStartRef.current) return;
      const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
      const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (Math.max(absDx, absDy) < 20) return;

      const dir = directionRef.current;
      if (absDx > absDy) {
        if (dx > 0 && dir.x !== -1) nextDirectionRef.current = { x: 1, y: 0 };
        else if (dx < 0 && dir.x !== 1) nextDirectionRef.current = { x: -1, y: 0 };
      } else {
        if (dy > 0 && dir.y !== -1) nextDirectionRef.current = { x: 0, y: 1 };
        else if (dy < 0 && dir.y !== 1) nextDirectionRef.current = { x: 0, y: -1 };
      }
    };

    canvas.addEventListener('touchstart', handleTouchStart, { passive: true });
    canvas.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      canvas.removeEventListener('touchstart', handleTouchStart);
      canvas.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  // ============ D-PAD HANDLER ============
  const handleDPad = (dir: string) => {
    if (gameState !== 'playing') return;
    const current = directionRef.current;
    switch (dir) {
      case 'up':
        if (current.y !== 1) nextDirectionRef.current = { x: 0, y: -1 };
        break;
      case 'down':
        if (current.y !== -1) nextDirectionRef.current = { x: 0, y: 1 };
        break;
      case 'left':
        if (current.x !== 1) nextDirectionRef.current = { x: -1, y: 0 };
        break;
      case 'right':
        if (current.x !== -1) nextDirectionRef.current = { x: 1, y: 0 };
        break;
    }
  };

  const togglePause = () => {
    if (gameState === 'playing') setGameState('paused');
    else if (gameState === 'paused') setGameState('playing');
  };

  // ============ RENDER ============
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-4 gap-4">
      {/* Header */}
      <div className="flex items-center justify-between w-full max-w-[500px]">
        <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-emerald-400 to-purple-500 bg-clip-text text-transparent">
          🐍 Змейка
        </h1>
        <div className="flex gap-4">
          <div className="text-center">
            <div className="text-[0.65rem] uppercase tracking-wider text-slate-400">Счёт</div>
            <div className="text-lg md:text-xl font-bold text-emerald-400">{score}</div>
          </div>
          <div className="text-center">
            <div className="text-[0.65rem] uppercase tracking-wider text-slate-400">Рекорд</div>
            <div className="text-lg md:text-xl font-bold text-amber-400">{highScore}</div>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative rounded-xl overflow-hidden border-2 border-slate-700 shadow-[0_0_40px_rgba(16,185,129,0.15)]">
        <canvas ref={canvasRef} className="block bg-slate-800" />

        {/* Pause indicator */}
        {gameState === 'paused' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="text-2xl font-bold text-amber-400 animate-pause-blink drop-shadow-[0_2px_10px_rgba(245,158,11,0.5)]">
              ⏸ ПАУЗА
            </div>
          </div>
        )}

        {/* Start Menu Overlay */}
        {gameState === 'menu' && (
          <div className="absolute inset-0 bg-slate-900/92 backdrop-blur-sm flex flex-col items-center justify-center gap-5 z-20 animate-fade-in">
            <div className="text-3xl font-bold">🐍 Змейка</div>
            <p className="text-slate-400 text-sm">Выберите сложность</p>
            <DifficultySelector difficulty={difficulty} onChange={setDifficulty} />
            <button
              onClick={startGame}
              className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all"
            >
              Начать игру
            </button>
            <p className="text-slate-500 text-xs">
              <kbd className="bg-slate-700 px-1.5 py-0.5 rounded text-[0.65rem] border border-slate-600">←↑↓→</kbd> или свайп для управления
            </p>
          </div>
        )}

        {/* Game Over Overlay */}
        {gameState === 'gameover' && (
          <div className="absolute inset-0 bg-slate-900/92 backdrop-blur-sm flex flex-col items-center justify-center gap-4 z-20 animate-fade-in">
            <div className="text-2xl font-bold">Игра окончена</div>
            <div className="text-4xl font-extrabold text-emerald-400 animate-pulse-score">{score}</div>
            {isNewRecord && (
              <div className="text-amber-400 font-semibold animate-bounce-in">🏆 Новый рекорд!</div>
            )}
            <p className="text-slate-400 text-sm">Выберите сложность</p>
            <DifficultySelector difficulty={difficulty} onChange={setDifficulty} />
            <button
              onClick={startGame}
              className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all"
            >
              Играть снова
            </button>
          </div>
        )}
      </div>

      {/* Desktop Controls */}
      <div className="flex gap-3 items-center">
        <button
          onClick={togglePause}
          disabled={gameState !== 'playing' && gameState !== 'paused'}
          className="w-11 h-11 rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-lg hover:border-emerald-500 hover:bg-emerald-500/10 active:scale-95 transition-all disabled:opacity-40 disabled:hover:border-slate-700"
          title="Пауза (Space)"
        >
          {gameState === 'paused' ? '▶' : '⏸'}
        </button>
        <button
          onClick={startGame}
          disabled={gameState === 'menu'}
          className="w-11 h-11 rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-lg hover:border-emerald-500 hover:bg-emerald-500/10 active:scale-95 transition-all disabled:opacity-40 disabled:hover:border-slate-700"
          title="Перезапуск (R)"
        >
          🔄
        </button>
      </div>

      {/* Mobile D-Pad */}
      <div className="hidden max-[600px]:grid grid-cols-3 gap-1.5 mt-2" style={{ gridTemplateAreas: '". up ." "left . right" ". down ."' }}>
        <button
          className="w-[60px] h-[60px] rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-2xl active:bg-emerald-500/20 active:border-emerald-500 active:scale-[0.92] transition-all"
          style={{ gridArea: 'up' }}
          onTouchStart={(e) => { e.preventDefault(); handleDPad('up'); }}
          onClick={() => handleDPad('up')}
        >▲</button>
        <button
          className="w-[60px] h-[60px] rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-2xl active:bg-emerald-500/20 active:border-emerald-500 active:scale-[0.92] transition-all"
          style={{ gridArea: 'left' }}
          onTouchStart={(e) => { e.preventDefault(); handleDPad('left'); }}
          onClick={() => handleDPad('left')}
        >◄</button>
        <button
          className="w-[60px] h-[60px] rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-2xl active:bg-emerald-500/20 active:border-emerald-500 active:scale-[0.92] transition-all"
          style={{ gridArea: 'right' }}
          onTouchStart={(e) => { e.preventDefault(); handleDPad('right'); }}
          onClick={() => handleDPad('right')}
        >►</button>
        <button
          className="w-[60px] h-[60px] rounded-xl border-2 border-slate-700 bg-slate-800 text-white flex items-center justify-center text-2xl active:bg-emerald-500/20 active:border-emerald-500 active:scale-[0.92] transition-all"
          style={{ gridArea: 'down' }}
          onTouchStart={(e) => { e.preventDefault(); handleDPad('down'); }}
          onClick={() => handleDPad('down')}
        >▼</button>
      </div>
    </div>
  );
}

// ============ DIFFICULTY SELECTOR COMPONENT ============
function DifficultySelector({ difficulty, onChange }: { difficulty: Difficulty; onChange: (d: Difficulty) => void }) {
  const options: Difficulty[] = ['easy', 'normal', 'hard'];

  return (
    <div className="flex gap-2">
      {options.map(opt => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-4 py-2 rounded-lg border-2 text-sm font-semibold transition-all ${
            difficulty === opt
              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-400'
              : 'border-slate-700 bg-transparent text-slate-400 hover:border-emerald-500 hover:text-white'
          }`}
        >
          {DIFFICULTIES[opt].label}
        </button>
      ))}
    </div>
  );
}

// ============ HELPER: ROUNDED RECT ============
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
