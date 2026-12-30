import type { BrowserWindow } from "electron";

/**
 * Turns the page's motion preference on or off, as the system setting would. The smoke test runs
 * with reduced motion, so the turn recap (GDD v1.51) shows its end state at once in every step but
 * its own; its hidden window could not draw the recap's frames anyway.
 */
export async function setMotion(
  win: BrowserWindow,
  value: "reduce" | "no-preference",
): Promise<void> {
  const tools = win.webContents.debugger;
  if (!tools.isAttached()) tools.attach();
  await tools.sendCommand("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value }],
  });
}
