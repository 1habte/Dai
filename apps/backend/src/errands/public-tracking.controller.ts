import { Controller, Get, NotFoundException, Param, Res } from "@nestjs/common";
import type { Response } from "express";
import { ErrandsService } from "./errands.service";

// Deliberately no @UseGuards here — this is the one part of the API meant
// to be reachable by anyone holding a share link, no Supabase session at
// all. ErrandsService.getPublicTracking already returns a narrow, sanitized
// payload (no customer identity, no handoff code, no contact info), so
// there's nothing sensitive being exposed by skipping auth on this route.
@Controller()
export class PublicTrackingController {
  constructor(private readonly errandsService: ErrandsService) {}

  @Get("public/errands/:shareToken")
  getTracking(@Param("shareToken") shareToken: string) {
    return this.errandsService.getPublicTracking(shareToken);
  }

  @Get("track/:shareToken")
  getTrackingPage(@Param("shareToken") shareToken: string, @Res() res: Response) {
    res.type("html").send(renderTrackingPage(shareToken));
  }

  // Chapa's return_url must be a real http(s) URL — a custom app scheme
  // (runnr://...) fails their own validation ("The return url must be a
  // valid URL"), which silently broke every checkout. This page is reached
  // in-app via expo-web-browser's openAuthSessionAsync, which intercepts
  // the navigation the instant it starts and closes itself — the app never
  // actually needs to load this HTML in the common case. The JS redirect
  // below is only a fallback for the rare case that interception didn't
  // fire (e.g. the checkout was opened in a real external browser).
  @Get("payment-return")
  getPaymentReturn(@Res() res: Response) {
    res.type("html").send(renderPaymentReturnPage());
  }
}

function renderPaymentReturnPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Payment complete — Dai</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F6F7F9; color: #181818; }
  .card { text-align: center; padding: 32px; }
  h1 { font-size: 18px; margin: 0 0 8px; }
  p { color: #6D7278; font-size: 13.5px; margin: 0; }
</style>
</head>
<body>
  <div class="card">
    <h1>Payment received</h1>
    <p>Returning you to Dai…</p>
  </div>
  <script>
    // Forwards ?flow=order|item|topup through to the app's deep link, so it
    // can send the customer back to wherever the checkout actually started
    // (the Wallet screen, in particular) instead of always landing on Home.
    var flow = new URLSearchParams(window.location.search).get("flow");
    window.location.href = "runnr://payment-return" + (flow ? "?flow=" + encodeURIComponent(flow) : "");
  </script>
</body>
</html>`;
}

function renderTrackingPage(shareToken: string): string {
  const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN ?? "";
  // Escaped into a JS string literal below — a shareToken is always our own
  // generated uuid, but treating it as untrusted input costs nothing here.
  const safeToken = JSON.stringify(shareToken);
  const safeMapboxToken = JSON.stringify(mapboxToken);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<title>Track your Dai order</title>
<link href="https://api.mapbox.com/mapbox-gl-js/v3.7.0/mapbox-gl.css" rel="stylesheet" />
<script src="https://api.mapbox.com/mapbox-gl-js/v3.7.0/mapbox-gl.js"></script>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #F6F7F9; }
  header { background: #F22B1D; color: #fff; padding: 20px 20px 44px; border-radius: 0 0 28px 28px; }
  .brand { font-weight: 800; font-size: 20px; letter-spacing: 0.2px; }
  #map { width: 100%; height: 300px; background: #E4E7EB; }
  .card { background: #fff; border-radius: 16px; padding: 18px; margin: -28px 16px 16px; box-shadow: 0 4px 16px rgba(11,27,43,0.08); position: relative; z-index: 2; }
  .pill { display: inline-flex; align-items: center; gap: 6px; background: #F2551F; color: #fff; font-size: 12px; font-weight: 700; border-radius: 999px; padding: 6px 12px; margin-bottom: 12px; }
  h1 { font-size: 19px; margin: 0 0 4px; color: #181818; }
  p.subtitle { margin: 0 0 16px; color: #6D7278; font-size: 13.5px; line-height: 1.4; }
  .envoy { display: flex; align-items: center; gap: 12px; padding-top: 14px; border-top: 1px solid #E4E7EB; }
  .envoy img, .envoy .fallback { width: 46px; height: 46px; border-radius: 23px; object-fit: cover; background: #181818; color: #F22B1D; display: flex; align-items: center; justify-content: center; font-weight: 800; }
  .envoy .name { font-weight: 700; color: #181818; font-size: 14.5px; }
  .envoy .meta { color: #6D7278; font-size: 12px; margin-top: 2px; }
  .state { text-align: center; padding: 60px 20px; color: #6D7278; font-size: 14px; }
  footer { text-align: center; padding: 20px; color: #9AA6B2; font-size: 11px; }
</style>
</head>
<body>
  <header><div class="brand">Dai</div></header>
  <div id="map"></div>
  <div id="content" class="card"><div class="state">Loading…</div></div>
  <footer>Live tracking link · Dai</footer>

<script>
(function () {
  var SHARE_TOKEN = ${safeToken};
  var MAPBOX_TOKEN = ${safeMapboxToken};
  mapboxgl.accessToken = MAPBOX_TOKEN;

  var STATUS_LABELS = {
    requested: "Requested", escrow_held: "Payment Held", runner_assigned: "Envoy Assigned",
    sourcing: "Sourcing", awaiting_customer_approval: "Awaiting Approval", purchased: "Purchased",
    en_route: "On The Way", delivered: "Delivered", completed: "Completed",
    cancelled: "Cancelled", disputed: "Disputed"
  };
  var PHASE_COPY = {
    requested: ["Request received", "We're finding the best envoy."],
    escrow_held: ["Request received", "We're finding the best envoy."],
    runner_assigned: ["Envoy on the way to pick up", "Heading to fetch the item."],
    sourcing: ["Envoy on the way to pick up", "Heading to fetch the item."],
    awaiting_customer_approval: ["Envoy on the way to pick up", "Heading to fetch the item."],
    purchased: ["Envoy on the way to pick up", "Heading to fetch the item."],
    en_route: ["On the way", "Your envoy is delivering the item."],
    delivered: ["Delivered!", "This order has arrived."],
    completed: ["Delivered!", "This order has arrived."],
    cancelled: ["Cancelled", "This request was cancelled."],
    disputed: ["Under review", "Our support team is reviewing this request."]
  };
  var VEHICLE_LABELS = { motorbike: "Motorbike", bicycle: "Bicycle", on_foot: "On Foot", car: "Car" };

  var map = new mapboxgl.Map({
    container: "map", style: "mapbox://styles/mapbox/light-v11",
    center: [38.7635, 9.005], zoom: 11.5, attributionControl: false, logoPosition: "bottom-right"
  });
  var stopMarkers = [];
  var runnerMarker = null;

  function clearStopMarkers() { stopMarkers.forEach(function (m) { m.remove(); }); stopMarkers = []; }

  function render(data) {
    var content = document.getElementById("content");
    var phase = PHASE_COPY[data.status] || ["Order update", ""];
    var isTerminalIssue = data.status === "cancelled" || data.status === "disputed";
    var pillColor = isTerminalIssue ? "#DC2626" : (data.status === "delivered" || data.status === "completed") ? "#16A34A" : "#F2551F";

    var runnerHtml = "";
    if (data.runner) {
      var initial = (data.runner.user.fullName || "E").charAt(0).toUpperCase();
      var avatar = data.runner.user.photoUrl
        ? '<img src="' + data.runner.user.photoUrl + '" />'
        : '<div class="fallback">' + initial + "</div>";
      runnerHtml =
        '<div class="envoy">' + avatar +
        '<div><div class="name">' + (data.runner.user.fullName || "Your envoy") + '</div>' +
        '<div class="meta">' + (VEHICLE_LABELS[data.runner.vehicleType] || data.runner.vehicleType) +
        " · ★ " + Number(data.runner.rating).toFixed(1) + "</div></div></div>";
    }

    content.innerHTML =
      '<span class="pill" style="background:' + pillColor + '">' + (STATUS_LABELS[data.status] || data.status) + "</span>" +
      "<h1>" + phase[0] + "</h1>" +
      '<p class="subtitle">' + phase[1] + "</p>" +
      runnerHtml;

    clearStopMarkers();
    var bounds = new mapboxgl.LngLatBounds();
    (data.stops || []).forEach(function (stop) {
      var el = document.createElement("div");
      el.style.width = "16px"; el.style.height = "16px"; el.style.borderRadius = "50%";
      el.style.background = stop.completedAt ? "#16A34A" : (stop.type === "dropoff" ? "#F2551F" : "#181818");
      el.style.border = "2px solid #fff"; el.style.boxShadow = "0 1px 4px rgba(0,0,0,0.3)";
      var marker = new mapboxgl.Marker(el).setLngLat([stop.lng, stop.lat]).addTo(map);
      stopMarkers.push(marker);
      bounds.extend([stop.lng, stop.lat]);
    });

    if (data.runner && data.runner.currentLat != null && data.runner.currentLng != null) {
      var pos = [data.runner.currentLng, data.runner.currentLat];
      if (!runnerMarker) {
        var rEl = document.createElement("div");
        rEl.style.width = "18px"; rEl.style.height = "18px"; rEl.style.borderRadius = "50%";
        rEl.style.background = "#F2551F"; rEl.style.border = "3px solid #fff";
        rEl.style.boxShadow = "0 0 0 6px rgba(242,85,31,0.25)";
        runnerMarker = new mapboxgl.Marker(rEl).setLngLat(pos).addTo(map);
      } else {
        runnerMarker.setLngLat(pos);
      }
      bounds.extend(pos);
    }

    if (!bounds.isEmpty()) {
      map.fitBounds(bounds, { padding: 60, maxZoom: 15.5, duration: 400 });
    }
  }

  function showError(message) {
    document.getElementById("content").innerHTML = '<div class="state">' + message + "</div>";
  }

  var pollTimer = null;
  function poll() {
    fetch("/public/errands/" + encodeURIComponent(SHARE_TOKEN))
      .then(function (res) {
        if (!res.ok) throw new Error(res.status === 404 ? "This tracking link isn't valid." : "Could not load this order.");
        return res.json();
      })
      .then(function (data) {
        render(data);
        var terminal = ["delivered", "completed", "cancelled", "disputed"].indexOf(data.status) !== -1;
        if (terminal && pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      })
      .catch(function (err) {
        showError(err.message || "Could not load this order.");
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      });
  }

  map.on("load", function () {
    poll();
    pollTimer = setInterval(poll, 6000);
  });
})();
</script>
</body>
</html>`;
}
