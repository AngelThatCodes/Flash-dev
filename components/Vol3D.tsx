"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { C } from "@/lib/theme";
import type { SeriesPoint } from "@/lib/types";

function volColor(t: number) {
  // green -> amber -> red across normalized volatility
  const a = new THREE.Color("#2EDB8A"),
    b = new THREE.Color("#FFB300"),
    c = new THREE.Color("#FF4D5E");
  return t < 0.5 ? a.clone().lerp(b, t * 2) : b.clone().lerp(c, (t - 0.5) * 2);
}

type Hover = { label: string; vol: number; earnings?: string; x: number; y: number };

export function Vol3D({
  items,
  rows,
  cols,
}: {
  items: SeriesPoint[];
  rows: number;
  cols: number;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<Hover | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !items.length) return;

    const W = mount.clientWidth,
      H = 320;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(W, H);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.cursor = "grab";
    renderer.domElement.style.touchAction = "none";

    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(6, 12, 8);
    scene.add(dir);

    const group = new THREE.Group();
    scene.add(group);

    const vMax = Math.max(...items.map((i) => i.v), 0.001);
    const gap = 1.05,
      maxH = 5;
    const offX = ((cols - 1) * gap) / 2,
      offZ = ((rows - 1) * gap) / 2;
    const meshes: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>[] = [];

    items.forEach((it, idx) => {
      const row = Math.floor(idx / cols),
        col = idx % cols;
      const t = it.v / vMax;
      const h = Math.max(0.08, t * maxH);
      const geo = new THREE.BoxGeometry(0.72, h, 0.72);
      const mat = new THREE.MeshLambertMaterial({ color: volColor(t) });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(col * gap - offX, h / 2, row * gap - offZ);
      mesh.userData = { label: it.p, vol: it.v, earnings: it.earnings };
      group.add(mesh);
      meshes.push(mesh);
    });

    const gridSize = Math.max(cols, rows) * gap + 2;
    const grid = new THREE.GridHelper(gridSize, Math.round(gridSize), 0x1e2933, 0x16202b);
    scene.add(grid);

    // camera orbit state (custom controls — drag to rotate, wheel to zoom)
    let theta = Math.PI / 4,
      phi = 1.05,
      radius = Math.max(cols, rows) * 1.9 + 4;
    const applyCam = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, maxH / 3, 0);
    };
    applyCam();

    let dragging = false,
      px = 0,
      py = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      px = e.clientX;
      py = e.clientY;
      renderer.domElement.style.cursor = "grabbing";
    };
    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = "grab";
    };

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let hovered: (typeof meshes)[number] | null = null;

    const onMove = (e: PointerEvent) => {
      if (dragging) {
        theta += (e.clientX - px) * 0.008;
        phi = Math.min(1.45, Math.max(0.35, phi - (e.clientY - py) * 0.006));
        px = e.clientX;
        py = e.clientY;
        applyCam();
        return;
      }
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ndc, camera);
      const hit = (ray.intersectObjects(meshes)[0]?.object as typeof hovered) || null;
      if (hit !== hovered) {
        if (hovered) hovered.material.emissive?.setHex?.(0x000000);
        hovered = hit;
        if (hovered) {
          hovered.material.emissive?.setHex?.(0x333333);
          setHover({
            label: hovered.userData.label,
            vol: hovered.userData.vol,
            earnings: hovered.userData.earnings,
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        } else setHover(null);
      } else if (hovered) {
        setHover((s) => s && { ...s, x: e.clientX - rect.left, y: e.clientY - rect.top });
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.min(60, Math.max(6, radius + e.deltaY * 0.02));
      applyCam();
    };

    const onLeave = () => setHover(null);

    const el = renderer.domElement;
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("wheel", onWheel, { passive: false });

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let raf: number;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!dragging && !reduceMotion) {
        theta += 0.0015;
        applyCam();
      }
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("wheel", onWheel);
      meshes.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      renderer.dispose();
      mount.removeChild(el);
    };
  }, [items, rows, cols]);

  return (
    <div style={{ position: "relative" }}>
      <div ref={mountRef} style={{ width: "100%", height: 320 }} />
      {hover && (
        <div
          style={{
            position: "absolute",
            left: Math.min(hover.x + 14, 560),
            top: hover.y + 10,
            background: "#050809",
            border: `1px solid ${C.border}`,
            padding: "6px 10px",
            fontSize: 11,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          <span style={{ color: C.muted }}>{hover.label}</span>{" "}
          <span style={{ color: C.amber, fontWeight: 700 }}>{Number(hover.vol).toFixed(1)}%</span>
          {hover.earnings && <span style={{ color: C.text }}> · EARNINGS {hover.earnings}</span>}
        </div>
      )}
      <div
        style={{
          position: "absolute",
          right: 8,
          bottom: 6,
          fontSize: 9,
          color: C.muted,
          letterSpacing: "0.08em",
        }}
      >
        DRAG TO ROTATE · SCROLL TO ZOOM
      </div>
    </div>
  );
}
