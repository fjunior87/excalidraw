import { useEffect, useRef } from "react";

import { Emitter, SVG_NS, getSvgPathFromStroke } from "@excalidraw/common";
import { LaserPointer } from "@excalidraw/laser-pointer";

import "./SVGLayer.scss";

import type { Trail } from "../animatedTrail";
import type { AppState } from "../types";

/** The SVG paths hold the finished marks; only the live path needs smoothing. */
export class AnnotationTrail {
  private group: SVGGElement | null = null;
  private current: { stroke: LaserPointer; path: SVGPathElement } | null = null;
  private frame: number | null = null;
  private changed = new Emitter();

  attach = (group: SVGGElement | null) => {
    this.group = group;
  };

  hasMarks = () => Boolean(this.group?.childElementCount);

  subscribe = (callback: () => void) => this.changed.on(callback);

  startPath(x: number, y: number) {
    if (!this.group) {
      return;
    }
    const path = document.createElementNS(SVG_NS, "path");
    const stroke = new LaserPointer({ size: 3 });
    stroke.addPoint([x, y, 1]);
    this.current = { stroke, path };
    this.drawCurrentPath();
    this.group.appendChild(path);
    this.changed.trigger();
  }

  addPoint(x: number, y: number) {
    if (this.current) {
      const { stroke } = this.current;
      const previousCount = stroke.originalPoints.length;
      stroke.addPoint([x, y, 1]);
      if (
        stroke.originalPoints.length !== previousCount &&
        this.frame === null
      ) {
        this.frame = requestAnimationFrame(() => {
          this.frame = null;
          this.drawCurrentPath();
        });
      }
    }
  }

  private drawCurrentPath() {
    if (this.current) {
      const { stroke, path } = this.current;
      path.setAttribute(
        "d",
        getSvgPathFromStroke(stroke.getStrokeOutline(), true),
      );
    }
  }

  private cancelFrame() {
    if (this.frame !== null) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  finishPath() {
    if (this.frame !== null) {
      this.cancelFrame();
      this.drawCurrentPath();
    }
    this.current = null;
  }

  cancelPath() {
    if (this.current) {
      this.cancelFrame();
      this.current.path.remove();
      this.current = null;
      this.changed.trigger();
    }
  }

  clear() {
    this.cancelFrame();
    this.current = null;
    this.group?.replaceChildren();
    this.changed.trigger();
  }
}

type SVGLayerProps = {
  trails: Trail[];
  annotationTrail: AnnotationTrail;
  viewport: Pick<AppState, "scrollX" | "scrollY" | "zoom">;
};

export const SVGLayer = ({
  trails,
  annotationTrail,
  viewport,
}: SVGLayerProps) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (svgRef.current) {
      for (const trail of trails) {
        trail.start(svgRef.current);
      }
    }

    return () => {
      for (const trail of trails) {
        trail.stop();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, trails);

  const { scrollX, scrollY, zoom } = viewport;

  return (
    <>
      {/* Scene points use the same editor-local origin as the canvas. */}
      <svg
        className="AnnotationLayer"
        style={{ position: "absolute", inset: 0 }}
        aria-hidden="true"
      >
        <g
          className="annotation-trail"
          ref={annotationTrail.attach}
          transform={`scale(${zoom.value}) translate(${scrollX} ${scrollY})`}
          fill="#ff6b35"
          stroke="#212529"
          strokeWidth={1.5}
          strokeLinejoin="round"
          paintOrder="stroke fill"
        />
      </svg>
      <div className="SVGLayer" aria-hidden="true">
        <svg ref={svgRef} />
      </div>
    </>
  );
};
