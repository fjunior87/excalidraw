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
    this.current = { stroke: new LaserPointer({ size: 3 }), path };
    this.addPoint(x, y);
    this.group.appendChild(path);
    this.changed.trigger();
  }

  addPoint(x: number, y: number) {
    if (this.current) {
      const { stroke, path } = this.current;
      stroke.addPoint([x, y, 1]);
      path.setAttribute(
        "d",
        getSvgPathFromStroke(stroke.getStrokeOutline(), true),
      );
    }
  }

  finishPath() {
    this.current = null;
  }

  cancelPath() {
    if (this.current) {
      this.current.path.remove();
      this.current = null;
      this.changed.trigger();
    }
  }

  clear() {
    this.current = null;
    this.group?.replaceChildren();
    this.changed.trigger();
  }
}

type SVGLayerProps = {
  trails: Trail[];
  annotationTrail: AnnotationTrail;
  viewport: Pick<
    AppState,
    | "width"
    | "height"
    | "offsetLeft"
    | "offsetTop"
    | "scrollX"
    | "scrollY"
    | "zoom"
  >;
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

  const { width, height, offsetLeft, offsetTop, scrollX, scrollY, zoom } =
    viewport;

  return (
    <div className="SVGLayer" aria-hidden="true">
      <svg ref={svgRef}>
        <svg
          x={offsetLeft}
          y={offsetTop}
          width={width}
          height={height}
          overflow="hidden"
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
      </svg>
    </div>
  );
};
