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
   * @typedef {Object} BookingWidgetOptions
   * @property {string} [business]
   * @property {string} [location]
   * @property {Element | string | null} [target]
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
  var MIN_DESKTOP_HEIGHT = 620;
  var MAX_DESKTOP_HEIGHT = 1800;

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
    if (!script?.parentNode) {
      throw new Error("Emm Booking: provide a target element.");
    }
    script.parentNode.insertBefore(created, script.nextSibling);
    return created;
  }

  function mobileViewportHeight() {
    return window.CSS?.supports("height", "100dvh") ? "100dvh" : "100vh";
  }

  /** @param {BookingWidgetOptions | undefined} options */
  function mount(options) {
    options = options ?? {};
    var business = safeSlug(options.business, "business slug");
    var location = options.location
      ? safeSlug(options.location, "location slug")
      : "";
    var scriptUrl = options.scriptUrl ?? installerScript?.src;
    var bookingUrl = String(
      options.bookingUrl ?? (scriptUrl ? new URL(scriptUrl).origin : ""),
    ).replace(/\/$/, "");
    if (!/^https?:\/\//.test(bookingUrl)) {
      throw new Error("Emm Booking: a valid booking URL is required.");
    }

    var target = resolveTarget(
      options.target,
      options.script ?? installerScript,
    );
    var root = document.createElement("div");
    var iframe = document.createElement("iframe");
    var source = new URL("/embed/" + encodeURIComponent(business), bookingUrl);
    var parentOrigin = window.location.origin;
    var desktopHeight = clampHeight(options.height);
    var media = window.matchMedia(MOBILE_QUERY);
    var onSuccess = options.onSuccess;

    if (location) source.searchParams.set("locationSlug", location);
    if (/^https?:\/\//.test(parentOrigin)) {
      source.searchParams.set("parentOrigin", parentOrigin);
    }

    root.setAttribute("data-emm-booking-widget", business);
    root.style.position = "relative";
    root.style.width = "100%";
    root.style.maxWidth = options.maxWidth ?? "1220px";
    root.style.margin = "0 auto";
    root.style.overflow = "hidden";
    root.style.background = "transparent";

    iframe.src = source.toString();
    iframe.title = options.title ?? "Online rezervacija";
    iframe.loading = options.loading ?? "eager";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.allow = "clipboard-write";
    iframe.setAttribute("allowtransparency", "true");
    iframe.style.display = "block";
    iframe.style.width = "100%";
    iframe.style.border = "0";
    iframe.style.background = "transparent";

    function applySize() {
      var height = media.matches
        ? mobileViewportHeight()
        : desktopHeight + "px";
      root.style.height = height;
      iframe.style.height = "100%";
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
        message.type === "booking:resize" &&
        !media.matches &&
        typeof message.height === "number" &&
        Number.isFinite(message.height)
      ) {
        desktopHeight = clampHeight(message.height);
        applySize();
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

    target.replaceChildren(root);
    root.appendChild(iframe);
    applySize();
    window.addEventListener("message", receiveMessage);
    if (media.addEventListener) media.addEventListener("change", applySize);
    else media.addListener(applySize);

    return {
      root: root,
      iframe: iframe,
      destroy: function () {
        window.removeEventListener("message", receiveMessage);
        if (media.removeEventListener)
          media.removeEventListener("change", applySize);
        else media.removeListener(applySize);
        root.remove();
      },
    };
  }

  var bookingWindow =
    /** @type {Window & { EmmBookingWidget?: { mount: typeof mount } }} */ (
      window
    );
  bookingWindow.EmmBookingWidget = bookingWindow.EmmBookingWidget ?? { mount };
  bookingWindow.EmmBookingWidget.mount = mount;

  if (installerScript && installerScript.dataset.auto !== "false") {
    var business = installerScript.dataset.business;
    if (business) {
      try {
        mount({
          business: business,
          location: installerScript.dataset.location,
          target: installerScript.dataset.target,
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
  }
})();
