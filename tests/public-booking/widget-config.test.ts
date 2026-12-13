import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_WIDGET_CONFIG,
  inheritedWidgetPoint,
  widgetConfigFromSettings,
  widgetInstallSnippet,
} from "../../src/lib/public-booking/widgetConfig.ts";

test("missing or broken stored config falls back to the defaults", () => {
  assert.deepEqual(widgetConfigFromSettings(null), DEFAULT_WIDGET_CONFIG);
  assert.deepEqual(
    widgetConfigFromSettings({ mode: "sideways" }),
    DEFAULT_WIDGET_CONFIG,
  );
});

test("a partial stored config keeps its values and fills the rest", () => {
  const config = widgetConfigFromSettings({ mode: "embed", height: 900 });
  assert.equal(config.mode, "embed");
  assert.equal(config.height, 900);
  assert.equal(config.buttonText, DEFAULT_WIDGET_CONFIG.buttonText);
});

test("a screen size without its own position inherits the next larger one", () => {
  const position = {
    side: "right" as const,
    x: 35,
    y: 30,
    small: { side: "left" as const, x: 10, y: 12 },
    tablet: null,
    mobile: null,
  };
  assert.deepEqual(inheritedWidgetPoint(position, "small"), {
    side: "right",
    x: 35,
    y: 30,
  });
  assert.deepEqual(inheritedWidgetPoint(position, "mobile"), position.small);
});

test("the snippet is one tag with only the key", () => {
  assert.equal(
    widgetInstallSnippet("https://sloth.hr", "studio-luna"),
    '<script data-no-optimize="1" data-no-defer="1" data-cfasync="false" src="https://sloth.hr/booking-widget.js" data-key="studio-luna" async></script>',
  );
});
