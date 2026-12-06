import React from "react";

import { KEYS } from "@excalidraw/common";

import { Excalidraw } from "../index";
import { API } from "../tests/helpers/api";
import { Keyboard } from "../tests/helpers/ui";
import {
  assertElements,
  fireEvent,
  render,
  screen,
  within,
} from "../tests/test-utils";

import { actionCut } from "./actionClipboard";
import { actionDeleteSelected } from "./actionDeleteSelected";

const { h } = window;

const clickDeleteDialogButton = (name: "Delete" | "Cancel") => {
  const dialog = screen.getByRole("dialog", { name: "Delete selection?" });
  fireEvent.click(within(dialog).getByRole("button", { name }));
};

describe("deleting a selection", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally />);
  });

  it("immediately deletes one element without a dialog", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    API.setElements([rectangle]);
    API.setSelectedElements([rectangle]);

    Keyboard.keyDown(KEYS.DELETE);

    expect(
      screen.queryByRole("dialog", { name: "Delete selection?" }),
    ).toBeNull();
    assertElements(h.elements, [{ id: rectangle.id, isDeleted: true }]);
  });

  it("leaves a multi-element selection intact until confirmed", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    const ellipse = API.createElement({ type: "ellipse" });
    API.setElements([rectangle, ellipse]);
    API.setSelectedElements([rectangle, ellipse]);

    Keyboard.keyDown(KEYS.BACKSPACE);
    expect(
      screen.getByRole("dialog", { name: "Delete selection?" }),
    ).not.toBeNull();
    assertElements(h.elements, [
      { id: rectangle.id, isDeleted: false, selected: true },
      { id: ellipse.id, isDeleted: false, selected: true },
    ]);
    clickDeleteDialogButton("Cancel");
    expect(
      screen.queryByRole("dialog", { name: "Delete selection?" }),
    ).toBeNull();
    assertElements(h.elements, [
      { id: rectangle.id, isDeleted: false, selected: true },
      { id: ellipse.id, isDeleted: false, selected: true },
    ]);

    Keyboard.keyDown(KEYS.DELETE);
    clickDeleteDialogButton("Delete");
    expect(
      screen.queryByRole("dialog", { name: "Delete selection?" }),
    ).toBeNull();
    assertElements(h.elements, [
      { id: rectangle.id, isDeleted: true },
      { id: ellipse.id, isDeleted: true },
    ]);
  });

  it("does not delete a different selection if the host changes it", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    const ellipse = API.createElement({ type: "ellipse" });
    const diamond = API.createElement({ type: "diamond" });
    API.setElements([rectangle, ellipse, diamond]);
    API.setSelectedElements([rectangle, ellipse]);

    Keyboard.keyDown(KEYS.DELETE);
    API.setSelectedElements([rectangle, diamond]);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: rectangle.id, isDeleted: false, selected: true },
      { id: ellipse.id, isDeleted: false },
      { id: diamond.id, isDeleted: false, selected: true },
    ]);
  });

  it("keeps cutting multiple elements immediate", () => {
    const rectangle = API.createElement({ type: "rectangle" });
    const ellipse = API.createElement({ type: "ellipse" });
    API.setElements([rectangle, ellipse]);
    API.setSelectedElements([rectangle, ellipse]);

    API.executeAction(actionCut);

    expect(
      screen.queryByRole("dialog", { name: "Delete selection?" }),
    ).toBeNull();
    assertElements(h.elements, [
      { id: rectangle.id, isDeleted: true },
      { id: ellipse.id, isDeleted: true },
    ]);
  });
});

describe("deleting selected elements when frame selected should keep children + select them", () => {
  beforeEach(async () => {
    await render(<Excalidraw />);
  });

  it("frame only", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    API.setElements([f1, r1]);

    API.setSelectedElements([f1]);
    API.executeAction(actionDeleteSelected);
    assertElements(h.elements, [
      { id: f1.id, isDeleted: false, selected: true },
      { id: r1.id, isDeleted: false, frameId: f1.id },
    ]);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true, frameId: null },
    ]);
  });

  it("frame + text container (text's frameId set)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: f1.id,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1]);
    API.executeAction(actionDeleteSelected);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + text container (text's frameId not set)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1]);
    API.executeAction(actionDeleteSelected);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + text container (text selected too)", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: r1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(r1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, r1, t1]);

    API.setSelectedElements([f1, t1]);
    API.executeAction(actionDeleteSelected);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + labeled arrow", async () => {
    const f1 = API.createElement({
      type: "frame",
    });

    const a1 = API.createElement({
      type: "arrow",
      frameId: f1.id,
    });

    const t1 = API.createElement({
      type: "text",
      width: 200,
      height: 100,
      fontSize: 20,
      containerId: a1.id,
      frameId: null,
    });

    h.app.scene.mutateElement(a1, {
      boundElements: [{ type: "text", id: t1.id }],
    });

    API.setElements([f1, a1, t1]);

    API.setSelectedElements([f1, t1]);
    API.executeAction(actionDeleteSelected);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: a1.id, isDeleted: false, selected: true },
      { id: t1.id, isDeleted: false },
    ]);
  });

  it("frame + children selected", async () => {
    const f1 = API.createElement({
      type: "frame",
    });
    const r1 = API.createElement({
      type: "rectangle",
      frameId: f1.id,
    });
    API.setElements([f1, r1]);

    API.setSelectedElements([f1, r1]);
    API.executeAction(actionDeleteSelected);
    clickDeleteDialogButton("Delete");

    assertElements(h.elements, [
      { id: f1.id, isDeleted: true },
      { id: r1.id, isDeleted: false, selected: true },
    ]);
  });
});
