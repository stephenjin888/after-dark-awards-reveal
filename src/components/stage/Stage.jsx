import { useEffect, useRef, useState } from "react";
import {
  StageBackDecor,
  StageBackground,
  StageFrontDecor,
  StageOverlay,
} from "@/components/stage/StageLayers";
import { cn } from "@/lib/utils";

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/**
 * Fixed 16:9 stage that scales to fit the viewport with letterboxing.
 * Content is authored at exactly 1920x1080 and never scrolls.
 */
export default function Stage({
  background,
  backDecor,
  frontDecor,
  overlay,
  children,
  className,
  onClick,
}) {
  const hostRef = useRef(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const fit = () => {
      const { width, height } = host.getBoundingClientRect();
      if (!width || !height) return;
      setScale(Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT));
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div
      ref={hostRef}
      onClick={onClick}
      className={cn("relative h-screen w-screen overflow-hidden bg-[#E6D6B4]", className)}
    >
      <div
        className="absolute left-1/2 top-1/2 origin-center"
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale || 0.001})`,
        }}
      >
        <StageBackground src={background} />
        <StageBackDecor>{backDecor}</StageBackDecor>
        <div className="absolute inset-0 z-10">{children}</div>
        <StageFrontDecor>{frontDecor}</StageFrontDecor>
        <StageOverlay>{overlay}</StageOverlay>
      </div>
    </div>
  );
}