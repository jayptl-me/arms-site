import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Accordion } from "../ui/accordion/accordion";
import { Tabs } from "../ui/tabs/tabs";
import { Tooltip } from "../ui/tooltip/tooltip";
import { DialogDemo, MenuDemo } from "./GalleryBits";

const demos = {
  tabs: () => (
    <Tabs
      tabs={[
        { value: "one", label: "First", panel: "First tab panel." },
        { value: "two", label: "Second", panel: "Second tab panel." },
        { value: "three", label: "Disabled", disabled: true },
      ]}
    />
  ),
  accordion: () => (
    <Accordion
      items={[
        { value: "a", heading: "What ARMS routes", content: "Calls from your agents to the services you use." },
        { value: "b", heading: "What it decides", content: "Every call passes a policy check first." },
      ]}
    />
  ),
  dialog: () => <DialogDemo />,
  tooltip: () => <Tooltip content="The verdict for this call" placement="top" triggerContent="Hover me" />,
  menu: () => <MenuDemo />,
} satisfies Record<string, () => ReactNode>;

type DemoName = keyof typeof demos;
const isDemo = (name: string | undefined): name is DemoName => name !== undefined && name in demos;

/** One demo as plain HTML at build time. */
export function LiveDemo({ name }: { name: DemoName }) {
  return demos[name]();
}

/** Replace each built demo with a working one in the browser. */
export function mountLiveDemos() {
  for (const slot of document.querySelectorAll<HTMLElement>("[data-live]")) {
    const name = slot.dataset.live;
    if (isDemo(name)) createRoot(slot, { identifierPrefix: name }).render(demos[name]());
  }
}
