import { useState, useEffect } from "react";

type BrowserName =
    | "firefox"
    | "samsung"
    | "opera"
    | "ie"
    | "edge"
    | "chrome"
    | "safari"
    | "unknown"
    | null;

export default function useDetectBrowser() {
  const [browserName, setBrowserName] = useState<BrowserName>(null);

  useEffect(() => {
    const userAgent = navigator.userAgent;
    let browser = "unknown";

    if (userAgent.includes("Firefox")) {
      browser = "firefox";
    } else if (userAgent.includes("SamsungBrowser")) {
      browser = "samsung";
    } else if (userAgent.includes("Opera") || userAgent.includes("OPR")) {
      browser = "opera";
    } else if (userAgent.includes("Trident")) {
      // MSIE
      browser = "ie";
    } else if (userAgent.includes("Edge")) {
      browser = "edge";
    } else if (userAgent.includes("Chrome") && !userAgent.includes("Edg")) {
      // Exclude Edge which also has "Chrome"
      browser = "chrome";
    } else if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) {
      // Exclude Chrome which also has "Safari"
      browser = "safari";
    }

    setBrowserName(browser as BrowserName);
  }, []);

  return browserName;
}
