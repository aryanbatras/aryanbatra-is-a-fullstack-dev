"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Orbit } from "lucide-react";
import styles from "@/styles/components/desktop/apps.module.css";

/**
 * Particle System — a Canvas2D particle field.
 *
 * Five presets, real physics and mouse force. Canvas2D keeps this working
 * everywhere (no WebGL context loss, no shader/point-size surprises) and
 * lets every particle glow additively on a dark field.
 */

type Preset = "galaxy" | "fire" | "rain" | "explosion" | "vortex";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: number;
}

const PRESETS: Record<
  Preset,
  { label: string; emoji: string; count: number; gravity: number; speed: number; life: number; hue: [number, number] }
> = {
  galaxy: { label: "Galaxy", emoji: "🌌", count: 1800, gravity: 0, speed: 0.55, life: 260, hue: [210, 290] },
  fire: { label: "Fire", emoji: "🔥", count: 1200, gravity: -0.02, speed: 1.6, life: 90, hue: [8, 52] },
  rain: { label: "Rain", emoji: "🌧", count: 1000, gravity: 0.12, speed: 1.1, life: 110, hue: [190, 220] },
  explosion: { label: "Explosion", emoji: "💥", count: 1600, gravity: 0.004, speed: 3.2, life: 80, hue: [18, 52] },
  vortex: { label: "Vortex", emoji: "🌀", count: 1400, gravity: 0, speed: 0.9, life: 220, hue: [150, 210] },
};

export default function ParticleApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef(0);
  const mouseRef = useRef({ x: 0.5, y: 0.5, inside: false });
  const [preset, setPreset] = useState<Preset>("galaxy");
  const [mouseInfluence, setMouseInfluence] = useState(0.6);
  const influenceRef = useRef(mouseInfluence);
  influenceRef.current = mouseInfluence;

  const spawn = useCallback((p: Preset, pcl: Particle, width: number, height: number) => {
    const cfg = PRESETS[p];
    const hue = cfg.hue[0] + Math.random() * (cfg.hue[1] - cfg.hue[0]);
    const cx = width / 2;
    const cy = height / 2;
    if (p === "galaxy" || p === "vortex") {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * Math.min(width, height) * 0.44;
      pcl.x = cx + Math.cos(angle) * radius;
      pcl.y = cy + Math.sin(angle) * radius * 0.62;
      const tangent = angle + Math.PI / 2;
      const speed = cfg.speed * (0.35 + Math.random() * 0.9);
      pcl.vx = Math.cos(tangent) * speed;
      pcl.vy = Math.sin(tangent) * speed;
      pcl.life = cfg.life * (0.6 + Math.random() * 0.4);
    } else if (p === "fire") {
      pcl.x = cx + (Math.random() - 0.5) * 110;
      pcl.y = height * 0.78 + (Math.random() - 0.5) * 40;
      pcl.vx = (Math.random() - 0.5) * cfg.speed * 0.6;
      pcl.vy = -Math.random() * cfg.speed * 1.4;
      pcl.life = cfg.life * (0.5 + Math.random() * 0.7);
    } else if (p === "rain") {
      pcl.x = Math.random() * width;
      pcl.y = -20 - Math.random() * height * 0.4;
      pcl.vx = (Math.random() - 0.5) * 0.25;
      pcl.vy = cfg.speed * (0.7 + Math.random() * 0.8);
      pcl.life = cfg.life;
    } else {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.random() * Math.min(width, height) * 0.08;
      pcl.x = cx + Math.cos(angle) * radius;
      pcl.y = cy + Math.sin(angle) * radius;
      const speed = cfg.speed * (0.4 + Math.random() * 1.1);
      pcl.vx = Math.cos(angle) * speed;
      pcl.vy = Math.sin(angle) * speed;
      pcl.life = cfg.life * (0.45 + Math.random() * 0.55);
    }
    pcl.maxLife = pcl.life;
    pcl.size = 0.8 + Math.random() * 2.1;
    pcl.hue = hue;
  }, []);

  const seed = useCallback((p: Preset) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const cfg = PRESETS[p];
    const particles: Particle[] = [];
    for (let i = 0; i < cfg.count; i += 1) {
      const particle: Particle = {
        x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 1, size: 1, hue: 0,
      };
      spawn(p, particle, width, height);
      // Stagger the first frame so the field is already alive on open.
      particle.life = Math.max(1, particle.life - Math.random() * (particle.maxLife ?? particle.life));
      particles.push(particle);
    }
    particlesRef.current = particles;
  }, [spawn]);

  useEffect(() => {
    seed(preset);
  }, [preset, seed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      width = canvas.clientWidth || 1;
      height = canvas.clientHeight || 1;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(32, now - last) / 16.667;
      last = now;

      // Trails: fade the previous frame instead of clearing it.
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(2, 2, 8, 0.22)";
      ctx.fillRect(0, 0, width, height);

      const cfg = PRESETS[preset];
      const mouse = mouseRef.current;
      const influence = influenceRef.current;
      const particles = particlesRef.current;
      const cx = width / 2;
      const cy = height / 2;

      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.life -= dt;

        if (preset === "galaxy" || preset === "vortex") {
          const dx = p.x - cx;
          const dy = (p.y - cy) / 0.62;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
          const orbit = preset === "vortex" ? 0.045 : 0.018;
          p.vx += (-dy / dist) * orbit * dt;
          p.vy += (dx / dist) * orbit * 0.62 * dt;
          p.vx *= 0.992;
          p.vy *= 0.992;
          if (dist > Math.min(width, height) * 0.62) {
            p.vx -= (dx / dist) * 0.02;
            p.vy -= (dy / dist) * 0.02;
          }
        } else {
          p.vy += cfg.gravity * dt;
          p.vx *= 0.999;
          p.vy *= 0.999;
        }

        if (mouse.inside && influence > 0) {
          const mx = mouse.x * width;
          const my = mouse.y * height;
          const dx = mx - p.x;
          const dy = my - p.y;
          const dist = Math.sqrt(dx * dx + dy * dy) + 18;
          const force = (influence * 1.6) / (dist * 0.7);
          p.vx += (dx / dist) * force * dt;
          p.vy += (dy / dist) * force * dt;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (
          p.life <= 0 ||
          p.x < -40 ||
          p.x > width + 40 ||
          p.y < -60 ||
          p.y > height + 60
        ) {
          spawn(preset, p, width, height);
        }

        const alpha = Math.min(1, (p.life / p.maxLife) * 1.4);
        ctx.fillStyle = `hsla(${p.hue}, 95%, ${62 + alpha * 18}%, ${alpha * 0.9})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.55 + alpha * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }

      // A soft core makes the galaxy and vortex read as a single object.
      if (preset === "galaxy" || preset === "vortex") {
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(width, height) * 0.32);
        glow.addColorStop(0, "rgba(130, 165, 255, 0.16)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      frameRef.current = requestAnimationFrame(frame);
    };
    frameRef.current = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameRef.current);
      observer.disconnect();
    };
  }, [preset, spawn]);

  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    mouseRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      inside: true,
    };
  };

  return (
    <div className={styles.particleApp}>
      <div className={styles.pgliteToolbar}>
        <Orbit size={12} />
        <span className={styles.pgliteStatus}>
          {PRESETS[preset].label} · {PRESETS[preset].count.toLocaleString()} particles
        </span>
      </div>

      <div className={styles.chartTypeBar}>
        {(["galaxy", "fire", "rain", "explosion", "vortex"] as Preset[]).map((p) => (
          <button
            key={p}
            className={`${styles.chartTypeBtn} ${preset === p ? styles.chartTypeBtnActive : ""}`}
            onClick={() => setPreset(p)}
          >
            {PRESETS[p].label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <label style={{ fontSize: 11, color: "#8888aa", display: "flex", alignItems: "center", gap: 4 }}>
          Mouse force:
          <input
            type="range"
            min={0}
            max={2}
            step={0.1}
            value={mouseInfluence}
            onChange={(e) => setMouseInfluence(Number(e.target.value))}
            style={{ width: 60 }}
          />
        </label>
      </div>

      <canvas
        ref={canvasRef}
        className={styles.fractalCanvas}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => { mouseRef.current.inside = false; }}
      />
    </div>
  );
}
