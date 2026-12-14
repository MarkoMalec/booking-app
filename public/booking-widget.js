(function () {
  "use strict";

  /**
   * @typedef {Object} BookingSuccessDetail
   * @property {string} confirmationToken
   * @property {string | undefined} confirmationUrl
   * @property {string} business
   * @property {string | null} location
   */

  /**
   * @typedef {{ side: "left" | "right", x: number, y: number }} WidgetPoint
   * @typedef {WidgetPoint & { small?: WidgetPoint | null, tablet?: WidgetPoint | null, mobile?: WidgetPoint | null }} WidgetPosition
   */

  /**
   * @typedef {Object} BookingWidgetOptions
   * @property {string} [business]
   * @property {string} [location]
   * @property {Element | string | null} [target]
   * @property {"embed" | "floating" | "custom"} [mode]
   * @property {WidgetPosition | "bottom-right" | "bottom-left" | "top-right" | "top-left"} [position]
   * @property {string} [buttonText]
   * @property {"icon-text" | "icon" | "text"} [buttonStyle]
   * @property {string} [color]
   * @property {"modal" | "side-panel" | "fullscreen"} [opening]
   * @property {string} [trigger]
   * @property {string | number} [height]
   * @property {string} [maxWidth]
   * @property {string} [bookingUrl]
   * @property {string} [scriptUrl]
   * @property {string} [title]
   * @property {"eager" | "lazy"} [loading]
   * @property {HTMLScriptElement | null} [script]
   * @property {(detail: BookingSuccessDetail) => void} [onSuccess]
   */

  var installerScript = /** @type {HTMLScriptElement | null} */ (
    document.currentScript
  );
  var MOBILE_QUERY = "(max-width: 767px)";
  var REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
  var MIN_DESKTOP_HEIGHT = 620;
  var MAX_DESKTOP_HEIGHT = 1800;
  var DEFAULT_CUSTOM_TRIGGER =
    '[data-emm-booking-open], a[href="#emm-booking"]';

  /** @param {unknown} value @param {string} label */
  function safeSlug(value, label) {
    var normalized = typeof value === "string" ? value.trim() : "";
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
      throw new Error("Emm Booking: invalid " + label + ".");
    }
    return normalized;
  }

  /** @param {unknown} value */
  function clampHeight(value) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed)) return 720;
    return Math.min(MAX_DESKTOP_HEIGHT, Math.max(MIN_DESKTOP_HEIGHT, parsed));
  }

  /** Largest screen width each position override applies to (SmartSite parity). */
  /** @type {Array<[string, number]>} */
  var BREAKPOINTS = [
    ["small", 991],
    ["tablet", 786],
    ["mobile", 576],
  ];

  /** @param {unknown} point @returns {WidgetPoint | null} */
  function safePoint(point) {
    if (!point || typeof point !== "object") return null;
    var value = /** @type {Record<string, unknown>} */ (point);
    /** @param {unknown} n */
    var offset = function (n) {
      var parsed = Math.round(Number(n));
      return Number.isFinite(parsed) ? Math.min(500, Math.max(0, parsed)) : 24;
    };
    return {
      side: value.side === "left" ? "left" : "right",
      x: offset(value.x),
      y: offset(value.y),
    };
  }

  /**
   * The floating button's place as CSS: `x` px from its side and `y` px from
   * the bottom, overridden per breakpoint. Media queries run wide to narrow, so
   * a size without its own value keeps the next larger one's.
   * Legacy `data-position="bottom-left"` strings still work (top maps to bottom).
   * @param {unknown} position
   */
  function positionCss(position) {
    var base =
      typeof position === "string"
        ? { side: position.indexOf("left") !== -1 ? "left" : "right", x: 20, y: 20 }
        : position;
    /** @param {WidgetPoint} point */
    var rule = function (point) {
      var other = point.side === "left" ? "right" : "left";
      return (
        ".emm-trigger{" + point.side + ":max(" + point.x + "px,env(safe-area-inset-" + point.side + "));" +
        other + ":auto;bottom:max(" + point.y + "px,env(safe-area-inset-bottom))}"
      );
    };
    var css = rule(safePoint(base) || { side: "right", x: 20, y: 20 });
    var record = /** @type {Record<string, unknown>} */ (base || {});
    BREAKPOINTS.forEach(function (breakpoint) {
      var point = safePoint(record[breakpoint[0]]);
      if (point) css += "@media(max-width:" + breakpoint[1] + "px){" + rule(point) + "}";
    });
    return css;
  }

  /** @param {unknown} value @param {string[]} allowed @param {string} fallback */
  function allowedValue(value, allowed, fallback) {
    return typeof value === "string" && allowed.indexOf(value) !== -1
      ? value
      : fallback;
  }

  /** @param {unknown} value */
  function safeColor(value) {
    var color = typeof value === "string" ? value.trim() : "";
    if (
      color &&
      color.length < 80 &&
      window.CSS &&
      typeof window.CSS.supports === "function" &&
      window.CSS.supports("color", color)
    ) {
      return color;
    }
    return "#18181B";
  }

  /** @param {string} color */
  function readableTextColor(color) {
    var match = /^#([0-9a-f]{6})$/i.exec(color);
    if (!match) return "#FFFFFF";
    var hex = match[1] || "000000";
    var luminance =
      (parseInt(hex.slice(0, 2), 16) * 299 +
        parseInt(hex.slice(2, 4), 16) * 587 +
        parseInt(hex.slice(4, 6), 16) * 114) /
      1000;
    return luminance > 155 ? "#111827" : "#FFFFFF";
  }

  /**
   * @param {Element | string | null | undefined} target
   * @param {HTMLScriptElement | null | undefined} script
   */
  function resolveTarget(target, script) {
    if (target instanceof Element) return target;
    if (typeof target === "string") {
      var selected = document.querySelector(target);
      if (selected) return selected;
      throw new Error("Emm Booking: data-target does not match an element.");
    }
    var created = document.createElement("div");
    if (!script || !script.parentNode) {
      throw new Error("Emm Booking: provide a target element.");
    }
    script.parentNode.insertBefore(created, script.nextSibling);
    return created;
  }

  function mobileViewportHeight() {
    return window.CSS && window.CSS.supports("height", "100dvh")
      ? "100dvh"
      : "100vh";
  }

  /** @param {string} paths */
  function createIcon(paths) {
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("width", "20");
    icon.setAttribute("height", "20");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "2");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML = paths;
    return icon;
  }

  /** @param {HTMLIFrameElement} iframe @param {URL} source @param {BookingWidgetOptions} options */
  function configureIframe(iframe, source, options) {
    iframe.src = source.toString();
    iframe.title = options.title || "Online rezervacija";
    iframe.loading = options.loading || "eager";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allow = "clipboard-write";
    iframe.setAttribute("allowtransparency", "true");
  }

  /** @param {BookingWidgetOptions | undefined} options */
  function mount(options) {
    options = options || {};
    var business = safeSlug(options.business, "business slug");
    var location = options.location
      ? safeSlug(options.location, "location slug")
      : "";
    var scriptUrl =
      options.scriptUrl || (installerScript && installerScript.src);
    var bookingUrl = String(
      options.bookingUrl || (scriptUrl ? new URL(scriptUrl).origin : ""),
    ).replace(/\/$/, "");
    if (!/^https?:\/\//.test(bookingUrl)) {
      throw new Error("Emm Booking: a valid booking URL is required.");
    }

    var mode = allowedValue(
      options.mode,
      ["embed", "floating", "custom"],
      "embed",
    );
    var source = new URL("/embed/" + encodeURIComponent(business), bookingUrl);
    var parentOrigin = window.location.origin;
    var iframe = document.createElement("iframe");
    var desktopHeight = clampHeight(options.height);
    var media = window.matchMedia(MOBILE_QUERY);
    var onSuccess = options.onSuccess;
    /** @type {HTMLElement} */
    var root;
    var destroyMode = function () {};
    var openMode = function () {};
    var closeMode = function () {};

    if (location) source.searchParams.set("locationSlug", location);
    if (/^https?:\/\//.test(parentOrigin)) {
      source.searchParams.set("parentOrigin", parentOrigin);
    }
    if (
      mode !== "embed" &&
      allowedValue(
        options.opening,
        ["modal", "side-panel", "fullscreen"],
        "fullscreen",
      ) === "fullscreen"
    ) {
      // The page then fills the screen with its own surface and centres the card.
      source.searchParams.set("layout", "fullscreen");
    }
    configureIframe(iframe, source, options);

    if (mode === "embed") {
      var target = resolveTarget(
        options.target,
        options.script || installerScript,
      );
      root = document.createElement("div");
      root.setAttribute("data-emm-booking-widget", business);
      root.style.position = "relative";
      root.style.width = "100%";
      root.style.maxWidth = options.maxWidth || "1220px";
      root.style.margin = "0 auto";
      root.style.overflow = "hidden";
      root.style.background = "transparent";

      iframe.style.display = "block";
      iframe.style.width = "100%";
      iframe.style.border = "0";
      iframe.style.background = "transparent";

      var applySize = function () {
        root.style.height = media.matches
          ? mobileViewportHeight()
          : desktopHeight + "px";
        iframe.style.height = "100%";
      };

      target.replaceChildren(root);
      root.appendChild(iframe);
      applySize();
      if (media.addEventListener) media.addEventListener("change", applySize);
      else media.addListener(applySize);
      destroyMode = function () {
        if (media.removeEventListener)
          media.removeEventListener("change", applySize);
        else media.removeListener(applySize);
        root.remove();
      };
    } else {
      var buttonStyle = allowedValue(
        options.buttonStyle,
        ["icon-text", "icon", "text"],
        "icon-text",
      );
      var opening = allowedValue(
        options.opening,
        ["modal", "side-panel", "fullscreen"],
        "fullscreen",
      );
      var color = safeColor(options.color);
      var foreground = readableTextColor(color);
      var buttonText =
        typeof options.buttonText === "string" && options.buttonText.trim()
          ? options.buttonText.trim().slice(0, 80)
          : "Rezerviraj termin";
      var triggerSelector = options.trigger || DEFAULT_CUSTOM_TRIGGER;
      try {
        document.documentElement.matches(triggerSelector);
      } catch (_error) {
        throw new Error("Emm Booking: invalid custom button selector.");
      }

      var host = document.createElement("div");
      host.setAttribute("data-emm-booking-widget", business);
      host.style.setProperty("all", "initial", "important");
      var shadow = host.attachShadow({ mode: "open" });
      var style = document.createElement("style");
      var mountingScript = options.script || installerScript;
      if (mountingScript && mountingScript.nonce) {
        style.nonce = mountingScript.nonce;
      }
      style.textContent =
        ":host{all:initial!important}" +
        "*,*::before,*::after{box-sizing:border-box}" +
        '.emm-trigger{position:fixed;z-index:2147483000;display:flex;align-items:center;justify-content:center;gap:9px;min-height:52px;padding:0 20px;border:0;border-radius:999px;background:var(--emm-color);color:var(--emm-foreground);font:600 15px/1 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:-.01em;box-shadow:0 10px 30px rgba(0,0,0,.2);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .18s ease,box-shadow .18s ease}' +
        ".emm-trigger:hover{transform:translateY(-2px);box-shadow:0 14px 34px rgba(0,0,0,.24)}.emm-trigger:active{transform:translateY(0) scale(.98)}.emm-trigger:focus-visible,.emm-close:focus-visible{outline:3px solid color-mix(in srgb,var(--emm-color),white 35%);outline-offset:3px}" +
        ".emm-trigger--icon{width:56px;height:56px;min-height:56px;padding:0}.emm-trigger--text svg{display:none}.emm-trigger--icon span{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}" +
        positionCss(options.position) +
        '.emm-overlay{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:32px;background:rgba(9,9,11,.62);font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;overscroll-behavior:contain}.emm-overlay[hidden]{display:none}.emm-dialog{position:relative;width:min(1120px,100%);height:min(820px,calc(100vh - 64px));height:min(820px,calc(100dvh - 64px));overflow:hidden;border-radius:20px;background:#fff;box-shadow:0 28px 90px rgba(0,0,0,.28)}' +
        ".emm-overlay--fullscreen{padding:0}" +
        ".emm-dialog--side-panel{position:absolute;top:0;right:0;width:min(620px,100%);height:100%;height:100dvh;border-radius:0;box-shadow:-24px 0 70px rgba(0,0,0,.24)}.emm-dialog--fullscreen{width:100%;height:100%;border-radius:0;box-shadow:none;opacity:0}.emm-dialog--fullscreen .emm-frame{background:transparent}" +
        // Modal: hugs the booking content (height sent by the iframe), close button sits above the card so it never covers it.
        ".emm-overlay--modal{padding:76px 32px 32px}.emm-dialog--modal{height:min(var(--emm-content-height,620px),calc(100vh - 108px));height:min(var(--emm-content-height,620px),calc(100dvh - 108px));overflow:visible;transition:height .3s cubic-bezier(.32,.72,0,1)}.emm-dialog--modal.emm-dialog--ready{background:transparent;box-shadow:0 28px 90px rgba(0,0,0,.32)}.emm-dialog--modal .emm-frame{border-radius:inherit;background:transparent}.emm-dialog--modal .emm-close{top:-56px;right:0;border-color:rgba(255,255,255,.28);background:rgba(255,255,255,.14);color:#fff;box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);transition:background .15s ease,transform .15s ease}.emm-dialog--modal .emm-close:hover{background:rgba(255,255,255,.26)}.emm-close:active{transform:scale(.94)}.emm-close:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
        ".emm-frame{display:block;width:100%;height:100%;border:0;background:#fff}.emm-close{position:absolute;z-index:2;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));display:flex;width:42px;height:42px;align-items:center;justify-content:center;border:1px solid rgba(24,24,27,.12);border-radius:999px;background:rgba(255,255,255,.94);color:#18181b;box-shadow:0 5px 20px rgba(0,0,0,.12);cursor:pointer;-webkit-tap-highlight-color:transparent}.emm-close:hover{background:#fff}" +
        "@media(max-width:767px){.emm-trigger{min-height:50px;padding:0 17px}.emm-trigger--icon{width:54px;height:54px;padding:0}.emm-overlay,.emm-overlay--modal{padding:0}.emm-dialog,.emm-dialog--side-panel,.emm-dialog--modal{width:100%;height:100%;height:100dvh;border-radius:0;overflow:hidden}.emm-dialog--modal.emm-dialog--ready{background:#fff}.emm-close,.emm-dialog--modal .emm-close{top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));border-color:rgba(24,24,27,.12);background:rgba(255,255,255,.94);color:#18181b}}" +
        "@media(prefers-reduced-motion:reduce){.emm-trigger,.emm-dialog--modal,.emm-close{transition:none}}";

      var overlay = document.createElement("div");
      overlay.className = "emm-overlay emm-overlay--" + opening;
      overlay.hidden = true;
      overlay.setAttribute("aria-hidden", "true");
      if (opening === "fullscreen") overlay.style.background = color;

      var dialog = document.createElement("div");
      dialog.className = "emm-dialog emm-dialog--" + opening;
      dialog.setAttribute("role", "dialog");
      dialog.setAttribute("aria-modal", "true");
      dialog.setAttribute("aria-label", iframe.title);

      var closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "emm-close";
      closeButton.setAttribute("aria-label", "Zatvori rezervaciju");
      closeButton.appendChild(createIcon('<path d="M18 6 6 18M6 6l12 12"/>'));
      dialog.appendChild(closeButton);
      iframe.className = "emm-frame";
      dialog.appendChild(iframe);
      overlay.appendChild(dialog);
      shadow.appendChild(style);

      /** @type {HTMLButtonElement | null} */
      var triggerButton = null;
      if (mode === "floating") {
        triggerButton = document.createElement("button");
        triggerButton.type = "button";
        triggerButton.className = "emm-trigger emm-trigger--" + buttonStyle;
        triggerButton.style.setProperty("--emm-color", color);
        triggerButton.style.setProperty("--emm-foreground", foreground);
        triggerButton.setAttribute("aria-haspopup", "dialog");
        triggerButton.setAttribute("aria-expanded", "false");
        triggerButton.appendChild(
          createIcon(
            '<path d="M8 2v4M16 2v4M3 10h18"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="m9 16 2 2 4-4"/>',
          ),
        );
        var triggerLabel = document.createElement("span");
        triggerLabel.textContent = buttonText;
        triggerButton.appendChild(triggerLabel);
        shadow.appendChild(triggerButton);
      }
      shadow.appendChild(overlay);
      (document.body || document.documentElement).appendChild(host);
      root = host;

      var state = "closed";
      /** @type {Element | null} */
      var lastTrigger = null;
      var previousHtmlOverflow = "";
      var previousBodyOverflow = "";
      var previousHtmlOverflowPriority = "";
      var previousBodyOverflowPriority = "";
      var lastOriginX = window.innerWidth / 2;
      var lastOriginY = window.innerHeight / 2;
      /** @type {Animation[]} */
      var animations = [];
      var reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;

      function cancelAnimations() {
        animations.forEach(function (animation) {
          animation.cancel();
        });
        animations = [];
      }

      /** @param {Element} element @param {Keyframe[]} keyframes @param {number} duration */
      function animate(element, keyframes, duration) {
        var finalFrame = keyframes[keyframes.length - 1] || {};
        if (reducedMotion || typeof element.animate !== "function") {
          Object.assign(/** @type {HTMLElement} */ (element).style, finalFrame);
          return Promise.resolve();
        }
        /** @type {Animation} */
        var animation;
        try {
          animation = element.animate(keyframes, {
            duration: duration,
            easing: "cubic-bezier(.22,1,.36,1)",
            fill: "forwards",
          });
        } catch (_error) {
          Object.assign(/** @type {HTMLElement} */ (element).style, finalFrame);
          return Promise.resolve();
        }
        animations.push(animation);
        return animation.finished
          .catch(function () {})
          .then(function () {
            Object.assign(
              /** @type {HTMLElement} */ (element).style,
              finalFrame,
            );
            animation.cancel();
            animations = animations.filter(function (item) {
              return item !== animation;
            });
          });
      }

      /** @param {HTMLElement} element */
      function focusWithoutScroll(element) {
        try {
          element.focus({ preventScroll: true });
        } catch (_error) {
          element.focus();
        }
      }

      function lockPage() {
        previousHtmlOverflow = document.documentElement.style.overflow;
        previousHtmlOverflowPriority =
          document.documentElement.style.getPropertyPriority("overflow");
        previousBodyOverflow = document.body
          ? document.body.style.overflow
          : "";
        previousBodyOverflowPriority = document.body
          ? document.body.style.getPropertyPriority("overflow")
          : "";
        document.documentElement.style.setProperty(
          "overflow",
          "hidden",
          "important",
        );
        if (document.body)
          document.body.style.setProperty("overflow", "hidden", "important");
      }

      function unlockPage() {
        document.documentElement.style.setProperty(
          "overflow",
          previousHtmlOverflow,
          previousHtmlOverflowPriority,
        );
        if (document.body) {
          document.body.style.setProperty(
            "overflow",
            previousBodyOverflow,
            previousBodyOverflowPriority,
          );
        }
      }

      /** @param {Element | null} trigger */
      async function open(trigger) {
        if (state !== "closed") return;
        cancelAnimations();
        state = "opening";
        lastTrigger = trigger;
        overlay.hidden = false;
        overlay.setAttribute("aria-hidden", "false");
        if (triggerButton) triggerButton.setAttribute("aria-expanded", "true");
        lockPage();

        var rect =
          trigger && trigger.getBoundingClientRect
            ? trigger.getBoundingClientRect()
            : null;
        var originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
        var originY = rect
          ? rect.top + rect.height / 2
          : window.innerHeight / 2;
        lastOriginX = originX;
        lastOriginY = originY;

        if (opening === "fullscreen") {
          var farX = Math.max(originX, window.innerWidth - originX);
          var farY = Math.max(originY, window.innerHeight - originY);
          var radius = Math.ceil(Math.sqrt(farX * farX + farY * farY));
          dialog.style.opacity = "0";
          overlay.style.clipPath =
            "circle(0px at " + originX + "px " + originY + "px)";
          await animate(
            overlay,
            [
              { clipPath: overlay.style.clipPath },
              {
                clipPath:
                  "circle(" +
                  radius +
                  "px at " +
                  originX +
                  "px " +
                  originY +
                  "px)",
              },
            ],
            520,
          );
          if (state !== "opening") return;
          await animate(dialog, [{ opacity: "0" }, { opacity: "1" }], 240);
        } else if (opening === "side-panel") {
          overlay.style.opacity = "1";
          await Promise.all([
            animate(
              overlay,
              [
                { backgroundColor: "rgba(9,9,11,0)" },
                { backgroundColor: "rgba(9,9,11,.62)" },
              ],
              240,
            ),
            animate(
              dialog,
              [
                { transform: "translateX(104%)" },
                { transform: "translateX(0)" },
              ],
              360,
            ),
          ]);
        } else {
          overlay.style.opacity = "1";
          await Promise.all([
            animate(
              overlay,
              [
                { backgroundColor: "rgba(9,9,11,0)" },
                { backgroundColor: "rgba(9,9,11,.62)" },
              ],
              220,
            ),
            animate(
              dialog,
              [
                { opacity: "0", transform: "translateY(14px) scale(.98)" },
                { opacity: "1", transform: "translateY(0) scale(1)" },
              ],
              300,
            ),
          ]);
        }
        if (state !== "opening") return;
        state = "open";
        focusWithoutScroll(closeButton);
        host.dispatchEvent(new CustomEvent("emm-booking:open"));
      }

      async function close() {
        if (state === "closed" || state === "closing") return;
        var interruptedOpening = state === "opening";
        cancelAnimations();
        state = "closing";
        if (interruptedOpening) {
          overlay.hidden = true;
          overlay.setAttribute("aria-hidden", "true");
          overlay.style.clipPath = "";
          dialog.style.opacity = "";
          dialog.style.transform = "";
          if (triggerButton)
            triggerButton.setAttribute("aria-expanded", "false");
          unlockPage();
          state = "closed";
          return;
        }
        if (opening === "fullscreen") {
          await animate(dialog, [{ opacity: "1" }, { opacity: "0" }], 150);
          await animate(
            overlay,
            [
              { clipPath: overlay.style.clipPath },
              {
                clipPath:
                  "circle(0px at " + lastOriginX + "px " + lastOriginY + "px)",
              },
            ],
            360,
          );
        } else if (opening === "side-panel") {
          await animate(
            dialog,
            [{ transform: "translateX(0)" }, { transform: "translateX(104%)" }],
            260,
          );
        } else {
          await animate(
            dialog,
            [
              { opacity: "1", transform: "scale(1)" },
              { opacity: "0", transform: "scale(.98)" },
            ],
            180,
          );
        }
        if (state !== "closing") return;
        overlay.hidden = true;
        overlay.setAttribute("aria-hidden", "true");
        overlay.style.clipPath = "";
        dialog.style.opacity = "";
        dialog.style.transform = "";
        if (triggerButton) triggerButton.setAttribute("aria-expanded", "false");
        unlockPage();
        state = "closed";
        if (lastTrigger instanceof HTMLElement) {
          focusWithoutScroll(lastTrigger);
        }
        host.dispatchEvent(new CustomEvent("emm-booking:close"));
      }

      /** @param {MouseEvent} event */
      function handleCustomTrigger(event) {
        if (mode !== "custom" || !(event.target instanceof Element)) return;
        var trigger = event.target.closest(triggerSelector);
        if (!trigger) return;
        event.preventDefault();
        void open(trigger);
      }

      /** @param {KeyboardEvent} event */
      function handleKeydown(event) {
        if (state === "closed") return;
        if (event.key === "Escape") {
          event.preventDefault();
          void close();
          return;
        }
        if (event.key !== "Tab") return;
        /** @type {Element[]} */
        var focusable = [closeButton, iframe];
        var current = shadow.activeElement;
        var index = current ? focusable.indexOf(current) : -1;
        if (event.shiftKey && index <= 0) {
          event.preventDefault();
          iframe.focus();
        } else if (!event.shiftKey && index === focusable.length - 1) {
          event.preventDefault();
          focusWithoutScroll(closeButton);
        }
      }

      /** @param {MouseEvent} event */
      function handleBackdrop(event) {
        if (event.target === overlay && opening !== "fullscreen") void close();
      }

      if (triggerButton) {
        triggerButton.addEventListener("click", function () {
          void open(triggerButton);
        });
      }
      closeButton.addEventListener("click", function () {
        void close();
      });
      overlay.addEventListener("click", handleBackdrop);
      document.addEventListener("click", handleCustomTrigger);
      document.addEventListener("keydown", handleKeydown);

      openMode = function () {
        void open(triggerButton || null);
      };
      closeMode = function () {
        void close();
      };
      destroyMode = function () {
        cancelAnimations();
        document.removeEventListener("click", handleCustomTrigger);
        document.removeEventListener("keydown", handleKeydown);
        if (state !== "closed") unlockPage();
        host.remove();
        state = "closed";
      };
    }

    /** @param {MessageEvent<unknown>} event */
    function receiveMessage(event) {
      if (event.origin !== new URL(bookingUrl).origin) return;
      if (event.source !== iframe.contentWindow) return;
      var message = /** @type {Record<string, unknown> | null} */ (event.data);
      if (
        !message ||
        message.version !== 1 ||
        typeof message.type !== "string"
      ) {
        return;
      }
      if (
        mode === "embed" &&
        message.type === "booking:resize" &&
        !media.matches &&
        typeof message.height === "number" &&
        Number.isFinite(message.height)
      ) {
        desktopHeight = clampHeight(message.height);
        root.style.height = desktopHeight + "px";
      }
      if (
        opening === "modal" &&
        message.type === "booking:resize" &&
        typeof message.height === "number" &&
        message.height > 0
      ) {
        dialog.style.setProperty(
          "--emm-content-height",
          Math.ceil(message.height) + "px",
        );
        dialog.classList.add("emm-dialog--ready");
      }
      if (
        message.type === "booking:success" &&
        typeof message.confirmationToken === "string"
      ) {
        var detail = {
          confirmationToken: message.confirmationToken,
          confirmationUrl:
            typeof message.confirmationUrl === "string"
              ? message.confirmationUrl
              : undefined,
          business: business,
          location: location || null,
        };
        root.dispatchEvent(
          new CustomEvent("emm-booking:success", { detail: detail }),
        );
        if (typeof onSuccess === "function") onSuccess(detail);
      }
    }

    window.addEventListener("message", receiveMessage);

    return {
      root: root,
      iframe: iframe,
      open: openMode,
      close: closeMode,
      destroy: function () {
        window.removeEventListener("message", receiveMessage);
        destroyMode();
      },
    };
  }

  var bookingWindow =
    /** @type {Window & { EmmBookingWidget?: { mount: typeof mount } }} */ (
      window
    );
  bookingWindow.EmmBookingWidget = bookingWindow.EmmBookingWidget || {
    mount: mount,
  };
  bookingWindow.EmmBookingWidget.mount = mount;

  /**
   * `<script src=".../booking-widget.js" data-key="business-slug" async>`: every
   * option is saved in the dashboard, so it is fetched instead of read from
   * attributes, and saved changes reach the website without new code.
   * @param {HTMLScriptElement} script
   */
  function mountFromKey(script) {
    var key = script.dataset.key || "";
    var origin = new URL(script.src).origin;
    fetch(
      origin +
        "/api/v1/public/businesses/" +
        encodeURIComponent(key) +
        "/widget",
      { credentials: "omit" },
    )
      .then(function (response) {
        return response.ok ? response.json() : null;
      })
      .then(function (config) {
        if (!config) return;
        var run = function () {
          try {
            mount({
              business: key,
              location: config.locationSlug || undefined,
              mode: config.mode,
              position: config.position,
              buttonText: config.buttonText,
              buttonStyle: config.buttonStyle,
              color: config.color,
              opening: config.opening,
              height: config.height,
              maxWidth: config.maxWidth + "px",
              title: config.title,
              script: script,
              scriptUrl: script.src,
            });
          } catch (error) {
            console.error(error);
          }
        };
        if (document.body) run();
        else document.addEventListener("DOMContentLoaded", run, { once: true });
      })
      .catch(function (error) {
        console.error("Emm Booking: settings could not load.", error);
      });
  }

  function autoMount() {
    if (!installerScript || installerScript.dataset.auto === "false") return;
    if (installerScript.dataset.key) {
      mountFromKey(installerScript);
      return;
    }
    var business = installerScript.dataset.business;
    if (!business) return;
    try {
      mount({
        business: business,
        location: installerScript.dataset.location,
        target: installerScript.dataset.target,
        mode: /** @type {BookingWidgetOptions["mode"]} */ (
          installerScript.dataset.mode
        ),
        position: /** @type {BookingWidgetOptions["position"]} */ (
          installerScript.dataset.position
        ),
        buttonText: installerScript.dataset.buttonText,
        buttonStyle: /** @type {BookingWidgetOptions["buttonStyle"]} */ (
          installerScript.dataset.buttonStyle
        ),
        color: installerScript.dataset.color,
        opening: /** @type {BookingWidgetOptions["opening"]} */ (
          installerScript.dataset.opening
        ),
        trigger: installerScript.dataset.trigger,
        bookingUrl: installerScript.dataset.bookingUrl,
        height: installerScript.dataset.height,
        maxWidth: installerScript.dataset.maxWidth,
        title: installerScript.dataset.title,
        script: installerScript,
        scriptUrl: installerScript.src,
      });
    } catch (error) {
      console.error(error);
    }
  }

  if (
    installerScript &&
    !installerScript.dataset.key &&
    installerScript.dataset.mode !== "embed" &&
    !document.body &&
    document.readyState === "loading"
  ) {
    document.addEventListener("DOMContentLoaded", autoMount, { once: true });
  } else {
    autoMount();
  }
})();
