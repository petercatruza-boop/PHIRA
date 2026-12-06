import { useEffect, type RefObject } from 'react';
import type { SceneConfig } from '../types';
import { computeBands, drawScene, type FrameAnalysis } from './render';

export function useVisualizer(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  sceneRef: RefObject<SceneConfig>,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const frequencyData = new Uint8Array(1024);
    const timeData = new Uint8Array(1024);
    let width = 0;
    let height = 0;
    let dprCap = 0;
    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothBass = 0;
    let beat = 0;
    let lastBeat = 0;
    let exportMode = false;

    const resize = () => {
      const scene = sceneRef.current;
      const exporting = Boolean(scene?.exporting);

      if (exporting !== exportMode) {
        exportMode = exporting;
        if (exporting) {
          canvas.width = 960;
          canvas.height = 540;
          width = 960;
          height = 540;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          return;
        }
      }

      if (exporting) {
        width = 960;
        height = 540;
        if (canvas.width !== 960 || canvas.height !== 540) {
          canvas.width = 960;
          canvas.height = 540;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        return;
      }

      const cap = scene?.appSettings.lowMemory
        ? 1
        : scene?.appSettings.maxDpr ?? 2;
      dprCap = cap;
      const dpr = Math.min(window.devicePixelRatio || 1, cap);
      width = Math.max(1, canvas.clientWidth);
      height = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const scene = sceneRef.current;
      if (!scene) return;

      const cap = scene.appSettings.lowMemory ? 1 : scene.appSettings.maxDpr;
      if (scene.exporting !== exportMode) resize();
      else if (!scene.exporting && cap !== dprCap) resize();

      const dt = Math.min(64, now - lastTime);
      lastTime = now;
      const speed = scene.visual.speed || 1;
      elapsed += (dt / 1000) * speed;

      const analyser = scene.analyser;
      if (analyser) {
        const binCount = Math.min(frequencyData.length, analyser.frequencyBinCount);
        analyser.getByteFrequencyData(frequencyData);
        analyser.getByteTimeDomainData(timeData);
        if (binCount < frequencyData.length) {
          frequencyData.fill(0, binCount);
        }
      } else {
        frequencyData.fill(0);
        timeData.fill(128);
      }

      const bands = computeBands(frequencyData, scene.visual.sensitivity);
      const previousBass = smoothBass;
      smoothBass += (bands.bass - smoothBass) * 0.18;

      if (
        analyser &&
        bands.bass > 0.2 &&
        bands.bass > previousBass * 1.28 &&
        now - lastBeat > 150
      ) {
        beat = 1;
        lastBeat = now;
      }
      beat = Math.max(0, beat - dt / 320);

      const frame: FrameAnalysis = {
        bins: frequencyData,
        timeData,
        ...bands,
        beat,
        time: elapsed,
      };

      drawScene(ctx, width, height, scene, frame);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [canvasRef, sceneRef]);
}
