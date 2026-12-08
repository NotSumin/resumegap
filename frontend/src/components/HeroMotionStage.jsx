import { useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

const WORDS = ['내가 찾던 합격의 비밀', '자사양식 10초 자동완성', 'AI 부분교정', '실전 압박면접 코칭', '굿바이브'];
const COLORS = ['#f7d21e', '#233396', '#d9261c', '#2f6f44', '#141517', '#86c297'];

// 부드러운 가속·감속 이징 함수
const easeOutCubic = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
const easeInOutCubic = (t) => {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

export default function HeroMotionStage() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let animId;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: -9999, y: -9999, radius: 180 };
    let startTime = null;

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const handleClick = (e) => {
      bodies.forEach((b) => {
        const dx = b.x - e.clientX;
        const dy = b.y - e.clientY;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 500) {
          const force = (500 - dist) * 0.06;
          b.vx += (dx / dist) * force;
          b.vy += (dy / dist) * force - 12;
          b.vAngle += (Math.random() - 0.5) * 0.25;
        }
      });
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('click', handleClick);

    const fillShapes = Array.from({ length: 28 }, (_, i) => ({
      x: (width * ((i % 7) + 0.5)) / 7 + (Math.random() - 0.5) * 80,
      targetY: (height * (Math.floor(i / 7) + 0.5)) / 4,
      baseR: Math.max(width, height) * 0.09,
      color: COLORS[i % COLORS.length],
      delay: i * 35,
    }));

    // Phase 3 물리 오브제 (Phase 2가 걷히기 직전 미리 위치에서 튀어나오도록 초기화)
    const bodies = Array.from({ length: 16 }, (_, i) => {
      const isPill = i < 7;
      const text = isPill ? WORDS[i % WORDS.length] : '';
      return {
        x: Math.random() * (width - 240) + 120,
        y: height * 0.35 + Math.random() * height * 0.3,
        vx: (Math.random() - 0.5) * 14,
        vy: -(Math.random() * 10 + 6),
        w: isPill ? Math.max(240, text.length * 26 + 70) : Math.random() * 90 + 70,
        h: isPill ? 76 : Math.random() * 90 + 70,
        text,
        color: COLORS[i % COLORS.length],
        angle: (Math.random() - 0.5) * 0.5,
        vAngle: (Math.random() - 0.5) * 0.06,
        restitution: 0.78,
      };
    });

    let frame = 0;

    const drawRoundedPill = (x, y, w, h, angle, color, text) => {
      const safeW = Math.max(2, w);
      const safeH = Math.max(2, h);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      ctx.beginPath();
      ctx.roundRect(-safeW / 2, -safeH / 2, safeW, safeH, safeH / 2);
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,0.12)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.fill();

      if (text) {
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = color === '#141517' || color === '#233396' || color === '#2f6f44' ? '#ffffff' : '#141517';
        ctx.font = '900 22px Pretendard, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 0, 2);
      }
      ctx.restore();
    };
    const render = (now) => {
      if (startTime === null) startTime = now;
      frame++;
      const elapsed = Math.max(0, now - startTime);
      ctx.clearRect(0, 0, width, height);

      // 1) [피날레 메인 화면]은 3.8초부터 서서히 나타나며 아래에 미리 깔림 (끊김 제거 핵심)
      if (elapsed >= 3800) {
        const enterAlpha = easeOutCubic((elapsed - 3800) / 900);
        ctx.save();
        ctx.globalAlpha = enterAlpha;

        // 유동적 배경 웨이브
        ctx.beginPath();
        ctx.moveTo(0, height);
        for (let x = 0; x <= width; x += 40) {
          const y = height * 0.62 + Math.sin(x * 0.004 + frame * 0.025) * 65 + Math.cos(x * 0.002 - frame * 0.015) * 40;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height);
        ctx.fillStyle = 'rgba(247, 210, 30, 0.22)';
        ctx.fill();

        // 메인 카피 (위에서 부드럽게 안착)
        const textSlide = (1 - easeOutCubic((elapsed - 3800) / 800)) * 40;
        ctx.fillStyle = '#141517';
        const mainSize = Math.min(width * 0.11, 145);
        ctx.font = `200 ${mainSize}px Pretendard, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('내가 찾던', width * 0.06, height * 0.34 + textSlide);
        ctx.font = `900 ${mainSize}px Pretendard, sans-serif`;
        ctx.fillText('굿바이브 합격 비결', width * 0.06, height * 0.34 + mainSize * 1.05 + textSlide);

        // 물리 엔진 업데이트 및 캡슐 렌더링
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i];
          b.vy += 0.42;
          b.x += b.vx;
          b.y += b.vy;
          b.angle += b.vAngle;

          const mdx = b.x - mouse.x;
          const mdy = b.y - mouse.y;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < mouse.radius && mDist > 0) {
            const push = (mouse.radius - mDist) * 0.08;
            b.vx += (mdx / mDist) * push;
            b.vy += (mdy / mDist) * push - 2;
            b.vAngle += (Math.random() - 0.5) * 0.05;
          }

          const halfW = b.w / 2;
          const halfH = b.h / 2;
          if (b.y + halfH > height - 20) {
            b.y = height - 20 - halfH;
            b.vy *= -b.restitution;
            b.vx *= 0.96;
            b.vAngle *= 0.92;
            if (Math.abs(b.vy) < 1.2 && Math.random() < 0.025) {
              b.vy = -(Math.random() * 14 + 10);
              b.vx += (Math.random() - 0.5) * 10;
              b.vAngle = (Math.random() - 0.5) * 0.12;
            }
          }
          if (b.x - halfW < 10) {
            b.x = 10 + halfW;
            b.vx *= -b.restitution;
          } else if (b.x + halfW > width - 10) {
            b.x = width - 10 - halfW;
            b.vx *= -b.restitution;
          }

          for (let j = i + 1; j < bodies.length; j++) {
            const b2 = bodies[j];
            const dx = b2.x - b.x;
            const dy = b2.y - b.y;
            const dist = Math.hypot(dx, dy);
            const minDist = (b.h + b2.h) * 0.55;
            if (dist < minDist && dist > 0) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;
              b.x -= nx * overlap * 0.5;
              b.y -= ny * overlap * 0.5;
              b2.x += nx * overlap * 0.5;
              b2.y += ny * overlap * 0.5;

              const dvx = b2.vx - b.vx;
              const dvy = b2.vy - b.vy;
              const impact = dvx * nx + dvy * ny;
              if (impact < 0) {
                const impulse = impact * 0.85;
                b.vx += nx * impulse;
                b.vy += ny * impulse;
                b2.vx -= nx * impulse;
                b2.vy -= ny * impulse;
              }
            }
          }

          drawRoundedPill(b.x, b.y, b.w, b.h, b.angle, b.color, b.text);
        }
        ctx.restore();
      }

      // 2) [PHASE 2: 도형 화면 꽉 채우기] 2.0초부터 오버랩 시작 -> 3.8~4.6초 사이 자연스럽게 페이드아웃되며 걷힘
      if (elapsed >= 2000 && elapsed < 4600) {
        const fadeIn = easeOutCubic((elapsed - 2000) / 450);
        const fadeOut = elapsed > 3800 ? 1 - easeInOutCubic((elapsed - 3800) / 800) : 1;
        const p2 = (elapsed - 2000) / 2600;

        ctx.save();
        ctx.globalAlpha = fadeIn * fadeOut;
        ctx.fillStyle = '#141517';
        ctx.fillRect(0, 0, width, height);

        fillShapes.forEach((s) => {
          const localT = Math.max(0, (elapsed - 2000 - s.delay) / 1400);
          if (localT <= 0) return;

          const easeT = easeOutCubic(Math.min(1, localT * 1.4));
          const bounceY = -100 + (s.targetY + 100) * easeT - Math.abs(Math.sin(localT * Math.PI * 2)) * (1 - Math.min(1, localT)) * 120;
          const expandScale = localT < 0.5 ? localT * 1.8 : 0.9 + Math.pow((localT - 0.5) / 0.5, 2) * 3.8;

          ctx.beginPath();
          ctx.arc(s.x, bounceY, Math.max(2, s.baseR * expandScale), 0, Math.PI * 2);
          ctx.fillStyle = s.color;
          ctx.fill();
        });

        if (p2 > 0.35) {
          const textPop = easeOutCubic((p2 - 0.35) / 0.25);
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.min(width * 0.09, 110) * (0.85 + textPop * 0.15)}px Pretendard, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('GOOD VIBE', width / 2, height / 2);
        }
        ctx.restore();
      }

      // 3) [PHASE 1: 대각선 슬래시 + 회전 캡슐] 0 ~ 2.5초 (끝부분에서 다크 캡슐이 팽창하며 Phase 2로 자연스럽게 전환)
      if (elapsed < 2500) {
        const p = elapsed / 2500;
        const exitZoom = elapsed > 1900 ? easeInOutCubic((elapsed - 1900) / 600) : 0;

        ctx.save();
        ctx.fillStyle = '#f7d21e';
        ctx.fillRect(0, 0, width, height);

        // 대각선 슬래시 바
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(-0.28 + exitZoom * 0.28);
        const barH = height * (0.44 + exitZoom * 0.8);
        ctx.fillStyle = '#233396';
        ctx.fillRect(-width, -barH / 2, width * 2, barH);
        ctx.restore();

        // 중앙 폭발 캡슐
        const scale = easeOutCubic(Math.min(1, p * 2.5));
        drawRoundedPill(width / 2, height / 2, width * 0.68 * scale, height * 0.38 * scale, p * 0.35, '#d9261c', '');

        // 중앙 다크 스퀘어 (끝부분에서 화면 전체로 커지며 Phase 2 배경색(#141517)과 완벽히 이어짐)
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(p * Math.PI * 2 * (1 - exitZoom));
        const baseSq = Math.min(width, height) * 0.24 * scale;
        const sqW = baseSq + exitZoom * width * 1.4;
        const sqH = baseSq + exitZoom * height * 1.4;
        ctx.fillStyle = '#141517';
        ctx.beginPath();
        ctx.roundRect(-sqW / 2, -sqH / 2, sqW, sqH, Math.max(0, 32 * (1 - exitZoom)));
        ctx.fill();
        ctx.restore();

        // 키네틱 멘트 (크로스페이드)
        ctx.globalAlpha = 1 - exitZoom;
        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.min(width * 0.08, 96)}px Pretendard, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p < 0.45 ? '커리어의 모든 것' : '굿바이브', width / 2, height / 2);
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  return (
    <section className="relative w-full h-screen bg-[#f5f6f7] overflow-hidden select-none">
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block cursor-pointer" />

      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none">
        <span className="text-[11px] font-extrabold text-[#141517]/50 bg-white/80 px-3 py-1 rounded-full">
          화면을 클릭하거나 마우스를 움직여 보세요
        </span>
        <div className="flex flex-col items-center -space-y-4 text-[#141517]/60">
          <ChevronDown className="w-7 h-7 animate-bounce" style={{ animationDelay: '0ms' }} />
          <ChevronDown className="w-7 h-7 animate-bounce" style={{ animationDelay: '140ms' }} />
          <ChevronDown className="w-7 h-7 animate-bounce" style={{ animationDelay: '280ms' }} />
        </div>
      </div>
    </section>
  );
}
