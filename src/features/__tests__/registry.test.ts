import { beforeEach, describe, expect, it } from "vitest";
import { registerBottomTab, registerToolRailItem, useRegistry } from "../registry";

const C = () => null;
beforeEach(() => useRegistry.setState({ menuItems: [], toolRailItems: [], transportItems: [], bottomTabs: [], sidePanels: [], canvasLayers: [], canvasOverlays: [] }));

describe("feature registry", () => {
  it("urut menurut order", () => {
    registerToolRailItem({ id: "b", order: 20, component: C });
    registerToolRailItem({ id: "a", order: 10, component: C });
    expect(useRegistry.getState().toolRailItems.map((i) => i.id)).toEqual(["a", "b"]);
  });
  it("id sama menggantikan (aman untuk HMR), tidak menggandakan", () => {
    registerBottomTab({ id: "w", order: 1, label: "Waveform", component: C });
    registerBottomTab({ id: "w", order: 1, label: "Waveform v2", component: C });
    const tabs = useRegistry.getState().bottomTabs;
    expect(tabs).toHaveLength(1);
    expect(tabs[0].label).toBe("Waveform v2");
  });
});
