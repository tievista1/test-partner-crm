// Virtual AI cursor that appears, glides to a target element, highlights it, and animates clicks.

import { useEffect, useState } from "react";
import { MousePointer2 } from "lucide-react";

const AICursor = ({ target, shouldClick = false, onArrive, onComplete }) => {
  const [position, setPosition] = useState({ x: 140, y: 500 });
  const [visible, setVisible] = useState(false);
  const [clicking, setClicking] = useState(false);

  // Animate appearance, movement to target, optional click pulse, and fade-out.
  useEffect(() => {
    if (!target) return undefined;

    const element =
      document.querySelector(`[data-ai-target="${target}"]`) ||
      document.getElementById(target);

    if (!element) return undefined;

    const timers = [];

    // 1. Appear on screen near the bottom-right voice control & TieVista AI dock.
    timers.push(
      setTimeout(() => {
        setPosition({
          x: Math.max(120, window.innerWidth - 260),
          y: Math.max(120, window.innerHeight - 100),
        });
        setVisible(true);
      }, 20)
    );

    // 2. Smoothly scroll the target section into view.
    timers.push(
      setTimeout(() => {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 120)
    );

    // 3. Move cursor to the center of the target element after scroll settles.
    timers.push(
      setTimeout(() => {
        const rect = element.getBoundingClientRect();
        setPosition({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        });
        onArrive?.(element);
      }, 550)
    );

    // 4. Perform click animation and trigger click if the command requires clicking.
    if (shouldClick) {
      timers.push(
        setTimeout(() => {
          setClicking(true);
        }, 1200)
      );
      timers.push(
        setTimeout(() => {
          setClicking(false);
          element.click();
        }, 1520)
      );
    }

    // 5. Hide cursor cleanly after completing the animation.
    timers.push(
      setTimeout(() => {
        setVisible(false);
        setClicking(false);
        onComplete?.();
      }, shouldClick ? 2100 : 3000)
    );

    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, [onArrive, onComplete, shouldClick, target]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed z-[9999] pointer-events-none select-none flex items-start gap-1.5"
      style={{
        left: position.x,
        top: position.y,
        transform: `translate(-4px, -4px) scale(${clicking ? 0.8 : 1})`,
        transition:
          "left 600ms cubic-bezier(0.22, 1, 0.36, 1), top 600ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms ease",
      }}
    >
      <div className="relative">
        {clicking && (
          <span className="absolute -inset-3 rounded-full border-2 border-[#E0B12D] animate-ping" />
        )}
        <MousePointer2
          size={28}
          className="text-black fill-[#E0B12D] drop-shadow-md"
          strokeWidth={1.75}
        />
      </div>
      <span className="bg-[#E0B12D] text-black border border-black/20 rounded-none px-2 py-0.5 text-[11px] font-bold shadow-md whitespace-nowrap poppins-sans">
        TieVista AI
      </span>
    </div>
  );
};

export default AICursor;
