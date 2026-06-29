"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { TelemetryPayload } from "@/lib/telemetry";

type SolarVisualizationProps = {
  telemetry: TelemetryPayload;
};

export function SolarVisualization({ telemetry }: SolarVisualizationProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.z = 4.2;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const sunGeometry = new THREE.SphereGeometry(1.2, 64, 64);
    const sunMaterial = new THREE.MeshBasicMaterial({ color: 0xff8c00 });
    const sun = new THREE.Mesh(sunGeometry, sunMaterial);
    scene.add(sun);

    const glowGeometry = new THREE.SphereGeometry(1.38, 64, 64);
    const glowMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd600,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    scene.add(glow);

    const hotspotMaterial = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const hotspotGeometry = new THREE.SphereGeometry(0.055, 16, 16);
    const hotspots = [
      new THREE.Vector3(-0.52, 0.42, 1.08),
      new THREE.Vector3(0.46, -0.18, 1.12),
      new THREE.Vector3(0.18, 0.64, 0.96)
    ].map((position) => {
      const hotspot = new THREE.Mesh(hotspotGeometry, hotspotMaterial);
      hotspot.position.copy(position);
      scene.add(hotspot);
      return hotspot;
    });

    const ringGeometry = new THREE.TorusGeometry(1.56, 0.008, 12, 128);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.32
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.rotation.x = Math.PI / 2.7;
    scene.add(ring);

    let frame = 0;
    const animate = () => {
      frame = window.requestAnimationFrame(animate);
      sun.rotation.y += 0.004;
      glow.rotation.y -= 0.002;
      ring.rotation.z += 0.003;
      hotspots.forEach((hotspot, index) => {
        hotspot.scale.setScalar(1 + Math.sin(Date.now() / 480 + index) * 0.22);
      });
      renderer.render(scene, camera);
    };

    const resize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener("resize", resize);
    animate();

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      container.removeChild(renderer.domElement);
      sunGeometry.dispose();
      sunMaterial.dispose();
      glowGeometry.dispose();
      glowMaterial.dispose();
      hotspotGeometry.dispose();
      hotspotMaterial.dispose();
      ringGeometry.dispose();
      ringMaterial.dispose();
      renderer.dispose();
    };
  }, []);

  const isElevated = telemetry.latest.riskLevel.toLowerCase().includes("high") || telemetry.latest.riskLevel.toLowerCase().includes("medium");

  return (
    <section id="science" className="relative z-10 mx-auto max-w-[1500px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="glass-panel scanner-line rounded-lg p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-3xl font-black uppercase text-isro-white">Solar Visualization</h2>
              <p className="mt-2 text-sm leading-6 text-slate-400">3D mission view with active-region markers and flare pulse state.</p>
            </div>
            <div className={`rounded border px-3 py-2 text-xs uppercase tracking-[0.2em] ${isElevated ? "border-isro-orange/40 bg-isro-orange/10 text-isro-orange" : "border-isro-green/40 bg-isro-green/10 text-isro-green"}`}>
              {isElevated ? "Pulse detected" : "Quiet corona"}
            </div>
          </div>
          <div className="relative mt-6 h-[460px] overflow-hidden rounded border border-white/10 bg-space-black/70">
            <div ref={containerRef} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,transparent_45%,rgba(5,7,13,0.82)_80%)]" />
            {isElevated && <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full border border-isro-orange/60" style={{ animation: "pulse-ring 1.8s ease-out infinite" }} />}
          </div>
        </div>

        <div className="grid gap-4">
          {[
            ["Active Regions", telemetry.hasScienceData ? "3 tracked hotspots" : "Standby"],
            ["Coronal Activity", isElevated ? "Elevated pulse" : "Nominal"],
            ["Soft X-ray Mode", telemetry.latest.softFlux === null ? "Awaiting signal" : "Signal acquired"],
            ["Hard X-ray Mode", telemetry.latest.hardFlux === null ? "Awaiting signal" : "Spike watch"]
          ].map(([label, value]) => (
            <div key={label} className="glass-panel rounded-lg p-5">
              <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">{label}</p>
              <p className="mt-3 text-2xl font-semibold text-isro-white">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

