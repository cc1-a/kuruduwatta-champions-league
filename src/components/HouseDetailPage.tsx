import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import type { BalanceStats, HouseId, HouseMeta, Player } from '../types/kcl';
import { ensureGsap, prefersReducedMotion } from '../utils/gsapSetup';
import { HouseMonogram } from './HouseMonogram';
import { TypewriterText } from './TypewriterText';

const FRAME_COUNT = 60;

interface SanctumTheme {
  leaderDisplay: string;
  domainTitle: string;
  primaryHex: string;
  secondaryHex: string;
  haloInner: string;
  haloOuter: string;
  wordmarkColor: string;
  veilGradient: string;
  beamColor: string;
  particleRgb: string;
  particleRgbAlt: string;
  particleMode: 'embers' | 'sparks' | 'motes' | 'ash';
  seqBase: string;
  warriorScale: number;
  warriorOffsetY: number;
  loreParagraph: string;
  battleCry: string;
  emblemType: 'sunburst' | 'hoplon' | 'laurel' | 'wheel';
}

const SANCTUM_THEMES: Record<HouseId, SanctumTheme> = {
  invictus: {
    leaderDisplay: 'Pranesh',
    domainTitle: 'Sanctum of Helios',
    primaryHex: '#D8A84E',
    secondaryHex: '#F3D89B',
    haloInner: 'rgba(216, 168, 78, 0.42)',
    haloOuter: 'rgba(130, 82, 18, 0.16)',
    wordmarkColor: 'rgba(235, 206, 146, 0.25)',
    veilGradient: 'linear-gradient(180deg, rgba(216,168,78,0.22) 0%, #080A0F 100%)',
    beamColor: 'rgba(243, 216, 155, 0.24)',
    particleRgb: '243, 209, 130',
    particleRgbAlt: '216, 140, 52',
    particleMode: 'embers',
    seqBase: '/images/captains/seq/invictus',
    warriorScale: 1.24,
    warriorOffsetY: 0.11,
    loreParagraph:
      'Forged in solar bronze and unbroken resolve, Invictus stands unyielding under pressure. Sharp discipline and relentless composure turn every decisive fixture into golden momentum.',
    battleCry: 'Unconquered beneath the golden sun.',
    emblemType: 'sunburst',
  },
  virtus: {
    leaderDisplay: 'Okitha',
    domainTitle: 'Citadel of Athena',
    primaryHex: '#5B88C7',
    secondaryHex: '#C79B59',
    haloInner: 'rgba(65, 110, 178, 0.44)',
    haloOuter: 'rgba(26, 48, 92, 0.18)',
    wordmarkColor: 'rgba(165, 194, 232, 0.24)',
    veilGradient: 'linear-gradient(180deg, rgba(59,98,160,0.24) 0%, #080A0F 100%)',
    beamColor: 'rgba(155, 194, 240, 0.22)',
    particleRgb: '150, 196, 245',
    particleRgbAlt: '205, 162, 92',
    particleMode: 'sparks',
    seqBase: '/images/captains/seq/virtus',
    warriorScale: 1.02,
    warriorOffsetY: 0.0,
    loreParagraph:
      'Clad in Aegean steel and bronze, Virtus commands the arena through strategy, courage, and shared honor. Every play elevates the entire shield wall from whistle to finale.',
    battleCry: 'Steady shield, fearless mind, unified line.',
    emblemType: 'hoplon',
  },
  gloria: {
    leaderDisplay: 'Resandi',
    domainTitle: 'Hall of Apollo & Nike',
    primaryHex: '#43A380',
    secondaryHex: '#E9DFC5',
    haloInner: 'rgba(48, 134, 102, 0.44)',
    haloOuter: 'rgba(16, 60, 46, 0.18)',
    wordmarkColor: 'rgba(176, 224, 204, 0.24)',
    veilGradient: 'linear-gradient(180deg, rgba(48,134,102,0.24) 0%, #080A0F 100%)',
    beamColor: 'rgba(205, 235, 218, 0.2)',
    particleRgb: '148, 228, 196',
    particleRgbAlt: '233, 223, 197',
    particleMode: 'motes',
    seqBase: '/images/captains/seq/gloria',
    warriorScale: 1.26,
    warriorOffsetY: 0.12,
    loreParagraph:
      'Crowned in laurel and calm precision, Gloria strikes with grace and relentless focus. Quiet preparation becomes unmistakable dominance when championship lights turn bright.',
    battleCry: 'Swift strike, laurel crown, eternal glory.',
    emblemType: 'laurel',
  },
  fortuna: {
    leaderDisplay: 'Sanila',
    domainTitle: 'Colosseum of Tyche',
    primaryHex: '#C7404E',
    secondaryHex: '#C9A45C',
    haloInner: 'rgba(178, 42, 56, 0.44)',
    haloOuter: 'rgba(92, 18, 26, 0.18)',
    wordmarkColor: 'rgba(232, 162, 168, 0.24)',
    veilGradient: 'linear-gradient(180deg, rgba(178,42,56,0.24) 0%, #080A0F 100%)',
    beamColor: 'rgba(235, 138, 128, 0.22)',
    particleRgb: '236, 118, 118',
    particleRgbAlt: '220, 174, 96',
    particleMode: 'ash',
    seqBase: '/images/captains/seq/fortuna',
    warriorScale: 1.02,
    warriorOffsetY: 0.0,
    loreParagraph:
      'Draped in imperial crimson and forged iron, Fortuna turns chaotic swings into decisive victories. Fearless instinct keeps the wheel turning in their favor when margins vanish.',
    battleCry: 'Bold hearts turn the wheel of fortune.',
    emblemType: 'wheel',
  },
};

function frameUrl(base: string, index: number): string {
  return `${base}/frame-${String(index + 1).padStart(3, '0')}.webp`;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothWindow(progress: number, enterStart: number, enterEnd: number, exitStart: number, exitEnd: number): number {
  if (progress <= enterStart || progress >= exitEnd) return 0;
  if (progress < enterEnd) return clamp01((progress - enterStart) / (enterEnd - enterStart));
  if (progress > exitStart) return clamp01((exitEnd - progress) / (exitEnd - exitStart));
  return 1;
}

function SanctumCanvas({ theme }: { theme: SanctumTheme }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 50 }, (_, idx) => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.1,
      vy:
        theme.particleMode === 'motes'
          ? 0.00045 + Math.random() * 0.00065
          : 0.0008 + Math.random() * 0.0014,
      vx: (Math.random() - 0.5) * 0.00045,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + Math.random() * 0.62,
      alt: idx % 3 === 0,
    }));

    const render = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const t = time * 0.001;

      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t * 0.8 + p.phase) * 0.00028;
        if (p.y < -0.04) {
          p.y = 1.04;
          p.x = 0.08 + Math.random() * 0.84;
        }
        if (p.x < -0.02) p.x = 1.02;
        if (p.x > 1.02) p.x = -0.02;

        const fadeEdge = Math.min(1, Math.min(p.y * 4, (1 - p.y) * 3.5));
        const twinkle = 0.62 + 0.38 * Math.sin(t * 2.1 + p.phase);
        const a = Math.max(0, p.alpha * fadeEdge * twinkle);
        const rgb = p.alt ? theme.particleRgbAlt : theme.particleRgb;
        const px = p.x * width;
        const py = p.y * height;

        const grad = ctx.createRadialGradient(px, py, 0, px, py, p.r * 3.8);
        grad.addColorStop(0, `rgba(${rgb}, ${a})`);
        grad.addColorStop(0.45, `rgba(${rgb}, ${a * 0.34})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

function SanctumHalo({ theme, progress }: { theme: SanctumTheme; progress: number }) {
  const spokes = Array.from({ length: 12 }, (_, i) => i * 30);
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const outerDeg = progress * 240;
  const innerDeg = -progress * 320;
  const scale = 0.94 + Math.sin(progress * Math.PI) * 0.16;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
    >
      {theme.emblemType === 'sunburst' ? (
        <div
          className="absolute h-[780px] w-[780px] rounded-full opacity-25"
          style={{
            transform: `rotate(${outerDeg * 0.6}deg) scale(${scale})`,
            background:
              'repeating-conic-gradient(from 0deg, rgba(216,168,78,0.48) 0deg 3deg, transparent 3deg 15deg)',
            maskImage:
              'radial-gradient(circle, transparent 18%, black 34%, black 52%, transparent 72%)',
            WebkitMaskImage:
              'radial-gradient(circle, transparent 18%, black 34%, black 52%, transparent 72%)',
          }}
        />
      ) : null}

      <svg
        viewBox="0 0 600 600"
        className="h-[420px] w-[420px] sm:h-[580px] sm:w-[580px] lg:h-[670px] lg:w-[670px]"
        style={{
          opacity: 0.44,
          transform: `rotate(${outerDeg}deg) scale(${scale})`,
        }}
      >
        <circle
          cx="300"
          cy="300"
          r="268"
          fill="none"
          stroke={theme.primaryHex}
          strokeWidth="1"
          strokeOpacity="0.48"
        />
        <circle
          cx="300"
          cy="300"
          r="254"
          fill="none"
          stroke={theme.secondaryHex}
          strokeWidth="0.75"
          strokeDasharray={theme.emblemType === 'hoplon' ? '14 8' : '3 9'}
          strokeOpacity="0.52"
        />
        {theme.emblemType === 'wheel'
          ? spokes.map((deg) => (
              <line
                key={deg}
                x1="300"
                y1="50"
                x2="300"
                y2="112"
                stroke={theme.secondaryHex}
                strokeWidth="0.9"
                strokeOpacity="0.5"
                transform={`rotate(${deg} 300 300)`}
              />
            ))
          : null}
        {ticks.map((deg) => (
          <line
            key={deg}
            x1="300"
            y1="30"
            x2="300"
            y2={deg % 30 === 0 ? '44' : '37'}
            stroke={theme.primaryHex}
            strokeWidth="0.9"
            strokeOpacity="0.58"
            transform={`rotate(${deg} 300 300)`}
          />
        ))}
      </svg>

      <svg
        viewBox="0 0 600 600"
        className="absolute h-[330px] w-[330px] sm:h-[450px] sm:w-[450px] lg:h-[520px] lg:w-[520px]"
        style={{
          opacity: 0.36,
          transform: `rotate(${innerDeg}deg) scale(${scale})`,
        }}
      >
        <circle
          cx="300"
          cy="300"
          r="222"
          fill="none"
          stroke={theme.secondaryHex}
          strokeWidth="0.85"
          strokeDasharray={theme.emblemType === 'laurel' ? '2 10 24 10' : '6 6'}
          strokeOpacity="0.55"
        />
        {theme.emblemType === 'hoplon' ? (
          <polygon
            points="300,90 482,195 482,405 300,510 118,405 118,195"
            fill="none"
            stroke={theme.primaryHex}
            strokeWidth="0.85"
            strokeOpacity="0.4"
          />
        ) : null}
        {theme.emblemType === 'sunburst' ? (
          <polygon
            points="300,82 350,250 518,300 350,350 300,518 250,350 82,300 250,250"
            fill="none"
            stroke={theme.secondaryHex}
            strokeWidth="0.8"
            strokeOpacity="0.34"
          />
        ) : null}
        {theme.emblemType === 'laurel' ? (
          <circle
            cx="300"
            cy="300"
            r="186"
            fill="none"
            stroke={theme.primaryHex}
            strokeWidth="1.2"
            strokeDasharray="18 6"
            strokeOpacity="0.42"
          />
        ) : null}
      </svg>
    </div>
  );
}

export interface HouseDetailPageProps {
  house: HouseMeta;
  allHouses: HouseMeta[];
  players: Player[];
  stats: BalanceStats;
  onSelectHousePage: (houseId: HouseId) => void;
  onBackToSite: () => void;
}

export function HouseDetailPage({
  house,
  allHouses,
  players,
  stats,
  onSelectHousePage,
  onBackToSite,
}: HouseDetailPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const seqCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroWordmarkRef = useRef<HTMLHeadingElement | null>(null);
  const warriorBoxRef = useRef<HTMLDivElement | null>(null);
  const framesRef = useRef<Array<HTMLImageElement | null>>([]);
  const targetFrameRef = useRef(0);
  const renderedFrameRef = useRef(0);
  const lastDrawnIdxRef = useRef(-1);

  const theme = SANCTUM_THEMES[house.id];

  useEffect(() => {
    setSearchQuery('');
    setProgress(0);
    targetFrameRef.current = 0;
    renderedFrameRef.current = 0;
    lastDrawnIdxRef.current = -1;
    window.scrollTo({ top: 0, behavior: 'auto' });

    if (!prefersReducedMotion()) {
      const gsap = ensureGsap();
      const targets: Element[] = [];
      if (heroWordmarkRef.current) targets.push(heroWordmarkRef.current);
      if (warriorBoxRef.current) targets.push(warriorBoxRef.current);
      if (targets.length > 0) {
        gsap.fromTo(
          heroWordmarkRef.current,
          { opacity: 0, filter: 'blur(14px)' },
          { opacity: 1, filter: 'blur(0px)', duration: 1.25, ease: 'expo.out' }
        );
        gsap.fromTo(
          warriorBoxRef.current,
          { opacity: 0, y: 36, scale: 0.94, filter: 'blur(8px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.15, ease: 'expo.out', delay: 0.12 }
        );
      }
    }
  }, [house.id]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Preload 60 transparent 15fps WebP frames + draw onto Retina canvas synced to scroll
  useEffect(() => {
    const canvas = seqCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const frames: Array<HTMLImageElement | null> = new Array(FRAME_COUNT).fill(null);
    framesRef.current = frames;
    let disposed = false;

    const drawFrame = (idx: number) => {
      // Find nearest loaded frame so scrubbing never flashes blank
      let chosen: HTMLImageElement | null = frames[idx];
      if (!chosen) {
        for (let d = 1; d < FRAME_COUNT; d += 1) {
          if (idx - d >= 0 && frames[idx - d]) {
            chosen = frames[idx - d];
            break;
          }
          if (idx + d < FRAME_COUNT && frames[idx + d]) {
            chosen = frames[idx + d];
            break;
          }
        }
      }
      if (!chosen || !chosen.naturalWidth) return false;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth || 460;
      const ch = canvas.clientHeight || 818;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const imgAspect = chosen.naturalWidth / chosen.naturalHeight;
      const boxAspect = cw / ch;
      let drawW = cw;
      let drawH = ch;
      if (imgAspect > boxAspect) {
        drawH = cw / imgAspect;
      } else {
        drawW = ch * imgAspect;
      }

      drawW *= theme.warriorScale;
      drawH *= theme.warriorScale;
      const drawX = (cw - drawW) / 2;
      const drawY = ch - drawH + ch * theme.warriorOffsetY;
      ctx.drawImage(chosen, drawX, drawY, drawW, drawH);
      return true;
    };

    // Load frame 0 eagerly so hero appears instantaneously
    const loadOne = (i: number) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = frameUrl(theme.seqBase, i);
      img.onload = () => {
        if (disposed) return;
        frames[i] = img;
        if (i === 0 && lastDrawnIdxRef.current < 0) {
          if (drawFrame(0)) lastDrawnIdxRef.current = 0;
        } else if (i === Math.round(renderedFrameRef.current)) {
          if (drawFrame(i)) lastDrawnIdxRef.current = i;
        }
      };
    };

    loadOne(0);
    if (!reducedMotion) {
      // Load every other frame first for ultra-responsive initial scrub, then fill in-betweens
      for (let i = 2; i < FRAME_COUNT; i += 2) loadOne(i);
      for (let i = 1; i < FRAME_COUNT; i += 2) loadOne(i);
    }

    const onScroll = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const total = Math.max(1, stage.offsetHeight - window.innerHeight);
      const next = clamp01(-rect.top / total);
      setProgress(next);
      targetFrameRef.current = reducedMotion ? 0 : next * (FRAME_COUNT - 1);
    };

    const onResize = () => {
      drawFrame(Math.max(0, Math.round(renderedFrameRef.current)));
    };

    let raf = 0;
    const tick = () => {
      if (disposed) return;
      // Smooth 15fps-friendly damped glide across frames
      const diff = targetFrameRef.current - renderedFrameRef.current;
      if (Math.abs(diff) > 0.01) {
        renderedFrameRef.current += diff * 0.16;
      } else {
        renderedFrameRef.current = targetFrameRef.current;
      }
      const idx = Math.max(0, Math.min(FRAME_COUNT - 1, Math.round(renderedFrameRef.current)));
      if (idx !== lastDrawnIdxRef.current) {
        if (drawFrame(idx)) {
          lastDrawnIdxRef.current = idx;
        }
      }
      raf = window.requestAnimationFrame(tick);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    raf = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [theme, reducedMotion]);

  const houseIndex = allHouses.findIndex((item) => item.id === house.id);
  const prevHouse = allHouses[(houseIndex - 1 + allHouses.length) % allHouses.length];
  const nextHouse = allHouses[(houseIndex + 1) % allHouses.length];

  const houseMembers = useMemo(
    () => players.filter((player) => player.house === house.id),
    [players, house.id]
  );

  const captains = useMemo(
    () => houseMembers.filter((player) => player.isCaptain),
    [houseMembers]
  );
  const viceCaptains = useMemo(
    () => houseMembers.filter((player) => Boolean(player.isViceCaptain)),
    [houseMembers]
  );
  const counts = stats.byHouse[house.id];

  const trimmed = searchQuery.trim().toLowerCase();
  const isSearching = trimmed.length >= 2;
  const searchMatches = useMemo(() => {
    if (!isSearching) return [];
    const tokens = trimmed.split(/\s+/).filter(Boolean);
    return players
      .filter((player) => {
        const hay = `${player.id} ${player.name}`.toLowerCase();
        return tokens.every((token) => hay.includes(token));
      })
      .slice(0, 8);
  }, [isSearching, players, trimmed]);

  // Story chapter opacities driven by scroll progress
  const arrivalOpacity = reducedMotion ? 1 : clamp01(1 - (progress - 0.14) / 0.16);
  const leftLoreOpacity = reducedMotion ? 1 : smoothWindow(progress, 0.2, 0.34, 0.62, 0.78);
  const rightStatsOpacity = reducedMotion ? 1 : smoothWindow(progress, 0.48, 0.62, 0.84, 0.96);
  const finaleOpacity = reducedMotion ? 1 : clamp01((progress - 0.82) / 0.14);
  const wordmarkScale = 1 + progress * 0.12;
  const wordmarkTracking = `${0.08 + progress * 0.08}em`;

  return (
    <div
      key={house.id}
      className="kcl-grid-bg relative min-h-screen overflow-x-clip bg-[#080A0F] text-[#F5F3EE]"
    >
      {/* Arrival veil curtain */}
      <div
        aria-hidden="true"
        className="kcl-sanctum-veil pointer-events-none fixed inset-0 z-50"
        style={{ background: theme.veilGradient }}
      />

      {/* Minimal sticky navigation */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[rgba(245,243,238,0.08)] bg-[#080A0F]/82 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
          <button
            type="button"
            onClick={onBackToSite}
            className="kcl-sm kcl-transition-colors inline-flex shrink-0 cursor-pointer items-center gap-2 text-[#A8A49B] hover:text-[#F5F3EE]"
          >
            <ArrowLeft size={15} strokeWidth={1.6} />
            <HouseMonogram size={22} variant="gold" title="KCL crest" />
            <span className="hidden sm:inline">All houses</span>
          </button>

          <nav aria-label="Switch house" className="flex items-center gap-4 overflow-x-auto sm:gap-7">
            {allHouses.map((item) => {
              const active = item.id === house.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectHousePage(item.id)}
                  className={`kcl-sm kcl-transition-colors shrink-0 cursor-pointer border-b py-1 font-medium whitespace-nowrap ${
                    active
                      ? 'text-[#F5F3EE]'
                      : 'border-transparent text-[#A8A49B] hover:text-[#F5F3EE]'
                  }`}
                  style={{ borderColor: active ? theme.primaryHex : 'transparent' }}
                >
                  {item.name}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Scroll progress hairline */}
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full origin-left"
          style={{
            backgroundColor: theme.primaryHex,
            transform: `scaleX(${progress})`,
            opacity: progress > 0.01 ? 0.85 : 0,
          }}
        />
      </header>

      {/* 340vh Sticky 15fps Scroll-Scrubbed 3D Godly Stage */}
      <section
        ref={stageRef}
        className={reducedMotion ? 'relative min-h-[100dvh]' : 'relative h-[340vh]'}
      >
        <div className="sticky top-0 flex h-[100dvh] w-full flex-col justify-between overflow-hidden pt-16">
          {/* Dynamic radial sanctum halo */}
          <div
            aria-hidden="true"
            className="kcl-sanctum-pulse pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 46% 52% at 50% 48%, ${theme.haloInner} 0%, ${theme.haloOuter} 40%, rgba(8,10,15,0) 74%)`,
            }}
          />

          {/* Heavenly spotlight cone */}
          <div
            aria-hidden="true"
            className="kcl-beam-sweep pointer-events-none absolute top-0 left-1/2 h-[92%] w-[360px] sm:w-[540px]"
            style={{
              background: `linear-gradient(180deg, ${theme.beamColor} 0%, rgba(8,10,15,0) 90%)`,
              clipPath: 'polygon(34% 0%, 66% 0%, 100% 100%, 0% 100%)',
              filter: 'blur(18px)',
            }}
          />

          {/* Elemental canvas particles */}
          <SanctumCanvas theme={theme} />

          {/* Scroll-rotating Greek halo rings */}
          <SanctumHalo theme={theme} progress={progress} />

          {/* Monumental background wordmark */}
          <h1
            ref={heroWordmarkRef}
            className="pointer-events-none absolute inset-x-0 top-1/2 z-0 select-none text-center font-display font-light uppercase leading-[0.82]"
            style={{
              fontSize: 'clamp(4.2rem, 15.5vw, 14rem)',
              color: theme.wordmarkColor,
              letterSpacing: wordmarkTracking,
              transform: `translateY(-52%) scale(${wordmarkScale})`,
            }}
          >
            {house.name}
          </h1>

          {/* Central 15fps scroll-scrubbed transparent WebP warrior canvas */}
          <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center justify-center px-4 sm:px-8">
            <div
              ref={warriorBoxRef}
              className="relative flex h-[62dvh] min-h-[380px] max-h-[700px] w-full max-w-[460px] items-end justify-center sm:h-[68dvh]"
            >
              {/* Ground glow beneath sandals */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2 left-1/2 h-10 w-64 -translate-x-1/2 rounded-full sm:w-80"
                style={{
                  background: `radial-gradient(ellipse at center, ${theme.haloInner} 0%, rgba(8,10,15,0) 74%)`,
                  filter: 'blur(10px)',
                }}
              />
              <canvas
                ref={seqCanvasRef}
                role="img"
                aria-label={`${house.name} leader ${theme.leaderDisplay} rotating 3D warrior sequence`}
                className="relative z-10 h-full w-full select-none"
                style={{
                  filter: `drop-shadow(0 24px 36px rgba(0,0,0,0.68)) drop-shadow(0 0 28px ${theme.haloOuter})`,
                }}
              />
            </div>

            {/* Chapter 2: Left lore reveal on desktop */}
            <div
              className="pointer-events-none absolute left-6 hidden max-w-xs border-l border-[rgba(245,243,238,0.14)] bg-[#080A0F]/68 px-5 py-4 backdrop-blur-sm lg:block xl:left-10"
              style={{
                opacity: leftLoreOpacity,
                transform: `translateY(${(1 - leftLoreOpacity) * 18}px)`,
              }}
            >
              <p
                className="font-display text-[1.9rem] font-normal leading-tight"
                style={{ color: theme.primaryHex }}
              >
                {theme.domainTitle}
              </p>
              <p className="kcl-body mt-3 text-[#F5F3EE]/88">{theme.loreParagraph}</p>
              <p className="kcl-sm mt-3 text-[#A8A49B]">
                Inspired by {house.deityInspiration}
              </p>
            </div>

            {/* Chapter 3: Right leadership & squad reveal on desktop */}
            <div
              className="pointer-events-none absolute right-6 hidden max-w-xs border-r border-[rgba(245,243,238,0.14)] bg-[#080A0F]/68 px-5 py-4 text-right backdrop-blur-sm lg:block xl:right-10"
              style={{
                opacity: rightStatsOpacity,
                transform: `translateY(${(1 - rightStatsOpacity) * 18}px)`,
              }}
            >
              <p className="kcl-sm text-[#A8A49B]">Captain</p>
              <p
                className="font-display text-[2rem] font-normal leading-tight"
                style={{ color: theme.primaryHex }}
              >
                {theme.leaderDisplay}
              </p>
              <p className="kcl-sm mt-4 text-[#A8A49B]">Vice captain</p>
              <p className="kcl-body text-[#F5F3EE]">
                {viceCaptains.length > 0
                  ? viceCaptains.map((player) => player.name).join(', ')
                  : 'To be selected'}
              </p>
              <div className="mt-5 flex justify-end gap-6 border-t border-[rgba(245,243,238,0.12)] pt-4">
                <div>
                  <p className="kcl-sm text-[#A8A49B]">Squad</p>
                  <p className="kcl-body tabular-nums text-[#F5F3EE]">{counts.players}</p>
                </div>
                <div>
                  <p className="kcl-sm text-[#A8A49B]">GM / Prospect</p>
                  <p className="kcl-body tabular-nums text-[#F5F3EE]">
                    {counts.gm} / {counts.prospect}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Arrival Captain Name & Finale Battle Cry (Bottom clearing) */}
          <div className="relative z-20 mx-auto mb-8 flex min-h-[108px] w-full max-w-2xl flex-col items-center justify-center px-6 text-center sm:mb-10">
            <div
              className="absolute inset-x-0 flex flex-col items-center"
              style={{
                opacity: arrivalOpacity,
                transform: `translateY(${(1 - arrivalOpacity) * -10}px)`,
              }}
            >
              <p
                className="font-display text-[2.2rem] font-normal leading-none tracking-[0.06em] sm:text-[2.7rem]"
                style={{ color: theme.primaryHex }}
              >
                <TypewriterText
                  text={theme.leaderDisplay}
                  triggerKey={house.id}
                  delay={0.3}
                  duration={0.8}
                  cursorColor={theme.primaryHex}
                />
              </p>
              <p className="kcl-sm mt-2 text-[#F5F3EE]/88">
                <TypewriterText
                  text={`Captain of ${house.name}, ${house.latinMeaning}`}
                  triggerKey={`${house.id}-sub`}
                  delay={0.85}
                  duration={1.1}
                  cursorColor={theme.primaryHex}
                />
              </p>
            </div>

            <div
              className="absolute inset-x-0 flex flex-col items-center"
              style={{
                opacity: finaleOpacity,
                transform: `translateY(${(1 - finaleOpacity) * 14}px)`,
              }}
            >
              <p
                className="font-display text-[1.7rem] font-normal leading-tight sm:text-[2.1rem]"
                style={{ color: theme.primaryHex }}
              >
                {theme.battleCry}
              </p>
              <p className="kcl-sm mt-1 text-[#A8A49B]">
                Led by {theme.leaderDisplay}
                {viceCaptains.length > 0
                  ? ` and ${viceCaptains.map((p) => p.name).join(', ')}`
                  : ''}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sanctum Details, Leadership & Check Placement (No slots!) */}
      <section className="relative z-10 border-t border-[rgba(245,243,238,0.1)] bg-[#080A0F]/95 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-6">
              <h2 className="kcl-heading text-[#F5F3EE]">
                <TypewriterText
                  text={theme.domainTitle}
                  onScroll
                  triggerKey={`${house.id}-domain`}
                  delay={0.05}
                  duration={0.85}
                  cursorColor={theme.primaryHex}
                />
              </h2>
              <p className="kcl-body mt-4 max-w-lg text-[#A8A49B]">{theme.loreParagraph}</p>
              <p className="kcl-sm mt-5 text-[#A8A49B]">
                Deity inspiration: <span className="text-[#F5F3EE]">{house.deityInspiration}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-6 border-t border-[rgba(245,243,238,0.1)] pt-8 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
              <div>
                <p className="kcl-sm text-[#A8A49B]">Captain</p>
                <p className="kcl-body mt-1 font-medium" style={{ color: theme.primaryHex }}>
                  {captains.length > 0
                    ? captains.map((player) => player.name).join(', ')
                    : theme.leaderDisplay}
                </p>
              </div>
              <div>
                <p className="kcl-sm text-[#A8A49B]">Vice captain</p>
                <p className="kcl-body mt-1 font-medium text-[#F5F3EE]">
                  {viceCaptains.length > 0
                    ? viceCaptains.map((player) => player.name).join(', ')
                    : 'To be selected'}
                </p>
              </div>
              <div>
                <p className="kcl-sm text-[#A8A49B]">Squad size</p>
                <p className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  {counts.players} players
                </p>
              </div>
              <div>
                <p className="kcl-sm text-[#A8A49B]">GM / Prospect</p>
                <p className="kcl-body tabular-nums mt-1 text-[#F5F3EE]">
                  {counts.gm} / {counts.prospect}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-16 border-t border-[rgba(245,243,238,0.1)] pt-12">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="kcl-heading text-[#F5F3EE]">Check Your Placement</h2>
              <p className="kcl-body mt-2 text-[#A8A49B]">
                Search your name to confirm whether you march with {house.name}.
              </p>

              <div className="relative mt-7">
                <Search
                  size={17}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#A8A49B]"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Type your name"
                  aria-label={`Search your name to check ${house.name} placement`}
                  className="kcl-body kcl-transition-colors w-full rounded-full border border-[rgba(245,243,238,0.18)] bg-[#10131B] py-3 pr-11 pl-12 text-[#F5F3EE] placeholder:text-[#A8A49B]/60 focus:border-[#C9A45C] focus:outline-none"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#A8A49B] hover:text-[#F5F3EE]"
                  >
                    <X size={16} strokeWidth={1.7} />
                  </button>
                ) : null}
              </div>

              {isSearching ? (
                <div className="mt-6 border-t border-[rgba(245,243,238,0.08)] text-left">
                  {searchMatches.length === 0 ? (
                    <p className="kcl-sm py-5 text-center text-[#A8A49B]">
                      No player found matching &ldquo;{searchQuery.trim()}&rdquo;.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[rgba(245,243,238,0.08)]">
                      {searchMatches.map((player) => {
                        const matchedHouse = allHouses.find((h) => h.id === player.house);
                        const inThisHouse = player.house === house.id;
                        return (
                          <li
                            key={player.id}
                            className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="kcl-body font-medium text-[#F5F3EE]">{player.name}</p>
                              <p className="kcl-sm tabular-nums text-[#A8A49B]">
                                {player.id}, {player.status}
                              </p>
                            </div>
                            <p
                              className="kcl-sm font-medium"
                              style={{
                                color: inThisHouse ? theme.primaryHex : '#A8A49B',
                              }}
                            >
                              {inThisHouse
                                ? `${house.name}${player.isCaptain ? ' (Captain)' : player.isViceCaptain ? ' (Vice captain)' : ''}`
                                : matchedHouse
                                  ? `Assigned to ${matchedHouse.name}`
                                  : 'Pending reveal'}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-16 flex items-center justify-between gap-4 border-t border-[rgba(245,243,238,0.1)] pt-8">
            <button
              type="button"
              onClick={() => onSelectHousePage(prevHouse.id)}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 text-[#A8A49B] hover:text-[#F5F3EE]"
            >
              <ArrowLeft size={15} strokeWidth={1.6} />
              <span>{prevHouse.name}</span>
            </button>

            <button
              type="button"
              onClick={onBackToSite}
              className="kcl-sm kcl-transition-colors cursor-pointer text-[#A8A49B] underline decoration-[rgba(245,243,238,0.2)] underline-offset-4 hover:text-[#F5F3EE]"
            >
              Back to KCL
            </button>

            <button
              type="button"
              onClick={() => onSelectHousePage(nextHouse.id)}
              className="kcl-sm kcl-transition-colors inline-flex cursor-pointer items-center gap-2 text-[#A8A49B] hover:text-[#F5F3EE]"
            >
              <span>{nextHouse.name}</span>
              <ArrowRight size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default HouseDetailPage;
