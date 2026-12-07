import { vi } from "vitest";

import { serializeAsJSON } from "../data/json";
import { CommandPalette, Excalidraw } from "../index";
import { getNormalizedZoom } from "../scene/normalize";

import { API } from "./helpers/api";
import { Pointer } from "./helpers/ui";
import {
  act,
  fireEvent,
  GlobalTestState,
  render,
  screen,
  waitFor,
} from "./test-utils";

const { h } = window;
const mouse = new Pointer("mouse");
const touch = new Pointer("touch", 2);
const secondTouch = new Pointer("touch", 3);
const pen = new Pointer("pen", 4);

const overlay = () => document.querySelector(".annotation-trail")!;
const marks = () => [...overlay().querySelectorAll("path")];
const laser = () =>
  document.querySelector('.SVGLayer > svg > path[d]:not([d=""])');
const tool = (type: "annotation" | "selection" | "laser") => {
  act(() => h.app.setActiveTool({ type }));
};
const openTools = () => fireEvent.click(screen.getByTitle("More tools"));
const draw = (pointer = mouse, y = 50) => {
  pointer.downAt(40, y);
  pointer.moveTo(55, y + 8);
  pointer.moveTo(70, y + 3);
  pointer.upAt(90, y + 5);
};
const advancePastLaserDecay = () => act(() => vi.advanceTimersByTime(1500));

describe("presentation annotations", () => {
  afterEach(() => vi.useRealTimers());

  it("keeps two scene-anchored marks without editing, serializing or broadcasting them", async () => {
    const onPointerUpdate = vi.fn();
    await render(
      <Excalidraw
        onPointerUpdate={onPointerUpdate}
        isCollaborating
        initialData={{ elements: [API.createElement({ type: "rectangle" })] }}
      />,
    );
    vi.useFakeTimers();
    const snapshot = (type: "local" | "database") =>
      serializeAsJSON(h.elements, h.state, {}, type);
    const localBefore = snapshot("local");
    const databaseBefore = snapshot("database");
    const undoBefore = [...h.history.undoStack];
    const redoBefore = [...h.history.redoStack];

    openTools();
    expect(
      screen.getByRole("menuitem", { name: "Clear annotations" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Annotation" }));
    draw();
    draw(mouse, 100);
    expect(h.state.activeTool.type).toBe("annotation");
    const paths = marks();
    expect(paths).toHaveLength(2);
    for (const path of paths) {
      expect(path.getAttribute("d")).toBeTruthy();
    }
    advancePastLaserDecay();
    tool("selection");
    API.setAppState({
      scrollX: 15,
      scrollY: -10,
      zoom: { value: getNormalizedZoom(2) },
    });
    expect(overlay()).toHaveAttribute(
      "transform",
      "scale(2) translate(15 -10)",
    );
    expect(marks()).toEqual(paths);
    expect(h.history.undoStack).toEqual(undoBefore);
    expect(h.history.redoStack).toEqual(redoBefore);
    expect(snapshot("local")).toBe(localBefore);
    expect(snapshot("database")).toBe(databaseBefore);
    expect(onPointerUpdate).not.toHaveBeenCalled();

    tool("laser");
    draw();
    expect(laser()).not.toBeNull();
    expect(onPointerUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        pointer: expect.objectContaining({ tool: "laser" }),
      }),
    );
    advancePastLaserDecay();
    expect(laser()).toBeNull();
    expect(marks()).toEqual(paths);
  });

  it("coalesces pointer moves into one redraw and flushes the final point", async () => {
    await render(<Excalidraw />);
    vi.useFakeTimers();
    tool("annotation");
    mouse.downAt(40, 50);
    const [path] = marks();
    const redraw = vi.spyOn(path, "setAttribute");

    mouse.moveTo(50, 55);
    mouse.moveTo(60, 60);
    mouse.moveTo(70, 62);
    expect(redraw).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(20));
    expect(redraw).toHaveBeenCalledTimes(1);
    const livePath = path.getAttribute("d");
    act(() => vi.advanceTimersByTime(100));
    expect(redraw).toHaveBeenCalledTimes(1);

    mouse.upAt(90, 65);
    expect(path.getAttribute("d")).not.toBe(livePath);
    act(() => vi.advanceTimersByTime(100));
    expect(redraw).toHaveBeenCalledTimes(2);
  });

  it("adds translated embed offsets only when converting input to scene coordinates", async () => {
    await render(
      <div style={{ transform: "translate(100px, 60px)" }}>
        <Excalidraw />
      </div>,
    );
    tool("annotation");
    draw();
    const transform = overlay().getAttribute("transform");
    // jsdom has no layout engine; assert the DOM/CSS positioning contract.
    const svg = overlay().closest("svg")!;
    expect(svg.parentElement).toBe(
      GlobalTestState.interactiveCanvas.parentElement,
    );
    expect(svg).toHaveStyle({ position: "absolute", inset: "0" });

    API.setAppState({ offsetLeft: 100, offsetTop: 60 });
    mouse.downAt(140, 110);
    mouse.moveTo(155, 118);
    mouse.moveTo(170, 113);
    mouse.upAt(190, 115);
    expect(marks()).toHaveLength(2);
    expect(marks()[1].getAttribute("d")).toBe(marks()[0].getAttribute("d"));
    expect(overlay()).toHaveAttribute("transform", transform);
  });

  it("clears marks from another tool and never revives a cleared stroke", async () => {
    const rect = API.createElement({ type: "rectangle" });
    await render(<Excalidraw initialData={{ elements: [rect] }} />);
    vi.useFakeTimers();
    tool("annotation");
    draw();
    draw(mouse, 100);
    tool("laser");
    draw();
    const laserPath = laser();
    expect(laserPath).not.toBeNull();

    openTools();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Clear annotations" }),
    );
    expect(marks()).toHaveLength(0);
    expect(laser()).toBe(laserPath);
    expect(h.state.activeTool.type).toBe("laser");
    expect(h.elements.map((element) => element.id)).toEqual([rect.id]);
    openTools();
    expect(
      screen.getByRole("menuitem", { name: "Clear annotations" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Annotation" }));

    mouse.downAt(50, 50);
    mouse.moveTo(60, 60);
    expect(marks()).toHaveLength(1);
    openTools();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Clear annotations" }),
    );
    mouse.moveTo(80, 80);
    mouse.upAt();
    advancePastLaserDecay();
    expect(marks()).toHaveLength(0);
    draw();
    expect(marks()).toHaveLength(1);
  });

  it("supports the mobile menu and interrupts touch and pen strokes correctly", async () => {
    const { container } = await render(
      <Excalidraw UIOptions={{ getFormFactor: () => "phone" }} />,
    );
    fireEvent.resize(window);
    await waitFor(() =>
      expect(container.querySelector(".mobile-toolbar")).not.toBeNull(),
    );
    openTools();
    fireEvent.click(screen.getByRole("menuitem", { name: "Annotation" }));
    expect(screen.getByTitle("More tools")).toHaveClass(
      "App-toolbar__extra-tools-trigger--selected",
    );
    draw(touch);
    expect(marks()).toHaveLength(1);

    touch.downAt(50, 50);
    touch.moveTo(55, 60);
    expect(marks()).toHaveLength(2);
    const beforePinch = h.state.zoom.value;
    secondTouch.downAt(80, 80);
    secondTouch.moveTo(100, 100);
    expect(h.state.zoom.value).toBeGreaterThan(beforePinch);
    touch.upAt();
    secondTouch.upAt();
    expect(marks()).toHaveLength(1);

    pen.downAt(50, 50);
    pen.moveTo(55, 60);
    expect(marks()).toHaveLength(2);
    fireEvent.pointerCancel(GlobalTestState.interactiveCanvas, {
      pointerId: 4,
      pointerType: "pen",
    });
    pen.moveTo(65, 60);
    pen.upAt();
    expect(marks()).toHaveLength(1);
    expect(h.state.penMode).toBe(true);
    draw(touch);
    expect(marks()).toHaveLength(1);
    draw(pen);
    expect(marks()).toHaveLength(2);
  });

  it("discards unfinished marks on tool and permission changes", async () => {
    const { rerender } = await render(<Excalidraw />);
    tool("annotation");
    draw();
    mouse.downAt(45, 70);
    tool("selection");
    mouse.upAt(60, 80);
    expect(marks()).toHaveLength(1);

    tool("annotation");
    mouse.downAt(45, 70);
    rerender(<Excalidraw viewModeEnabled />);
    mouse.upAt(60, 80);
    expect(marks()).toHaveLength(1);
    expect(screen.queryByTitle("More tools")).toBeNull();
    draw();
    expect(marks()).toHaveLength(1);

    rerender(
      <Excalidraw interaction={{ enabled: { tools: { laser: true } } }} />,
    );
    expect(screen.queryByTitle("More tools")).toBeNull();
    draw();
    expect(marks()).toHaveLength(1);
    expect(h.state.activeTool.type).not.toBe("annotation");
  });

  it("applies a host-controlled Annotation tool once view mode ends", async () => {
    const activeTool = { type: "annotation" } as const;
    const { rerender } = await render(
      <Excalidraw viewModeEnabled activeTool={activeTool} />,
    );
    expect(h.state.activeTool.type).not.toBe("annotation");
    draw();
    expect(marks()).toHaveLength(0);

    rerender(<Excalidraw viewModeEnabled={false} activeTool={activeTool} />);
    expect(h.state.activeTool.type).toBe("annotation");
    draw();
    expect(marks()).toHaveLength(1);
  });

  it("offers Annotation in the command palette only when the tool is available", async () => {
    const openPalette = () => {
      API.setAppState({ openDialog: { name: "commandPalette" } });
      fireEvent.change(screen.getByPlaceholderText(/Search menus, commands/), {
        target: { value: "Annotation" },
      });
    };

    const { rerender } = await render(
      <Excalidraw>
        <CommandPalette />
      </Excalidraw>,
    );
    openPalette();
    fireEvent.click(screen.getByText("Annotation"));
    expect(h.state.activeTool.type).toBe("annotation");

    rerender(
      <Excalidraw UIOptions={{ tools: { annotation: false } }}>
        <CommandPalette />
      </Excalidraw>,
    );
    openPalette();
    expect(screen.queryByText("Annotation")).toBeNull();
  });

  it("clears on reset or remount and does not restore the annotation tool", async () => {
    const { unmount } = await render(<Excalidraw />);
    tool("annotation");
    draw();
    mouse.downAt(45, 70);
    act(() => h.app.api.resetScene());
    mouse.upAt(60, 80);
    expect(marks()).toHaveLength(0);

    tool("annotation");
    draw();
    expect(marks()).toHaveLength(1);
    const activeTool = h.state.activeTool;
    pen.downAt(45, 70);
    unmount();
    await render(<Excalidraw initialData={{ appState: { activeTool } }} />);
    expect(marks()).toHaveLength(0);
    expect(h.state.activeTool.type).not.toBe("annotation");
    tool("annotation");
    draw();
    expect(marks()).toHaveLength(1);
  });
});
