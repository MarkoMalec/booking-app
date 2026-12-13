"use client";

import type * as React from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "~/lib/utils";

interface TabData {
  id: string;
  label: string;
  content: React.ReactNode;
}

interface VerticalTabsProps {
  tabs: TabData[];
  defaultTab?: string;
  onTabChange?: (tabId: string) => void;
}

export default function VerticalTabs({
  tabs,
  defaultTab,
  onTabChange,
}: VerticalTabsProps) {
  const handleTabChange = (value: string) => {
    if (onTabChange) {
      onTabChange(value);
    }
  };

  return (
    // Built on the primitive, not ui/tabs: this layout (strip on phones, rail
    // from md up) is its own design, not a variant of the segmented tabs.
    <TabsPrimitive.Root
      defaultValue={defaultTab ?? tabs[0]?.id}
      onValueChange={handleTabChange}
      className="flex w-full shrink-0 flex-col gap-3 md:min-h-[400px] md:flex-row md:gap-5"
    >
      <TabsPrimitive.List className={cn("inline-flex h-9 items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground", "sticky top-0 z-30 -mx-1 h-auto w-auto shrink-0 justify-start gap-2 overflow-x-auto border-b border-border bg-card/95 px-1 py-3 backdrop-blur-sm md:static md:mx-0 md:w-44 md:flex-col md:items-stretch md:overflow-visible md:border-b-0 md:bg-transparent md:p-0")}>
        {tabs.map((tab) => (
          <TabsPrimitive.Tab
            key={tab.id}
            value={tab.id}
            className={cn("inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-active:bg-background data-active:text-foreground data-active:shadow-sm", "shrink-0 rounded-lg border border-transparent bg-transparent px-4 py-2.5 text-base font-medium text-muted-foreground shadow-none hover:bg-primary/5 hover:text-foreground data-active:border-primary data-active:bg-primary/10 data-active:text-foreground data-active:shadow-none md:w-full md:justify-start")}
          >
            {tab.label}
          </TabsPrimitive.Tab>
        ))}
      </TabsPrimitive.List>
      <div className="min-w-0 flex-1">
        {tabs.map((tab) => (
          <TabsPrimitive.Panel key={tab.id} value={tab.id} className={cn("mt-2 ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", "mt-0 border-0")}>
            <div className="flex h-full flex-col space-y-4">{tab.content}</div>
          </TabsPrimitive.Panel>
        ))}
      </div>
    </TabsPrimitive.Root>
  );
}
