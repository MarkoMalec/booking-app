"use client";

import type * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";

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
    <Tabs
      defaultValue={defaultTab ?? tabs[0]?.id}
      onValueChange={handleTabChange}
      className="flex w-full shrink-0 flex-col gap-3 md:min-h-[400px] md:flex-row md:gap-5"
    >
      <TabsList className="sticky top-0 z-30 -mx-1 h-auto w-auto shrink-0 justify-start gap-2 overflow-x-auto border-b border-border bg-card/95 px-1 py-3 backdrop-blur-sm md:static md:mx-0 md:w-44 md:flex-col md:items-stretch md:overflow-visible md:border-b-0 md:bg-transparent md:p-0">
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="shrink-0 rounded-lg border border-transparent bg-transparent px-4 py-2.5 text-base font-medium text-muted-foreground shadow-none hover:bg-primary/5 hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-primary/10 data-[state=active]:text-foreground data-[state=active]:shadow-none md:w-full md:justify-start"
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <div className="min-w-0 flex-1">
        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} className="mt-0 border-0">
            <div className="flex h-full flex-col space-y-4">{tab.content}</div>
          </TabsContent>
        ))}
      </div>
    </Tabs>
  );
}
