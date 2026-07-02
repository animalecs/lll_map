const DATA_URL = "kumasi_transport_map.json";
const DEFAULT_VIEW = [6.688, -1.62];
const DEFAULT_ZOOM = 12;

let map;
let markerCluster;
let factoryMarker;

function isValidCoordinate(lat, lon) {
    return Number.isFinite(lat) && Number.isFinite(lon);
}

function getLocationLabel(color) {
    switch (color) {
        case "blue":
            return "Location 1";
        case "green":
            return "Location 2";
        case "red":
            return "Factory";
        default:
            return "Location";
    }
}

function getMarkerRadius(location) {
    const base = 6 + Math.sqrt(Math.max(1, Number(location.workers) || 1));
    const color = String(location.color || "").toLowerCase();
    if (color === "red" || color === "#ef4444" || color === "#ff0000") {
        return Math.max(base + 4, 13);
    }
    return base;
}

function createFactoryMarker(location) {
    const marker = L.marker([location.lat, location.lon], {
        icon: L.divIcon({
            html: '<div style="width:16px;height:16px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#ef4444;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,.25);"></div>',
            className: "",
            iconSize: [16, 16],
            iconAnchor: [8, 16],
        }),
        zIndexOffset: 1000,
        riseOnHover: true,
    });

    marker.bindPopup(`
    <strong>${location.name}</strong>
    Location type: ${location.typeLabel}<br>
    Workers: ${location.workers}<br>
    Latitude: ${Number(location.lat).toFixed(6)}<br>
    Longitude: ${Number(location.lon).toFixed(6)}
  `);

    marker.bindTooltip(location.name, {
        direction: "top",
        offset: [0, -8],
        opacity: 0.95,
    });

    return marker;
}

function createMarker(location) {
  const markerColor = location.color || "#3b82f6";
  const marker = L.circleMarker([location.lat, location.lon], {
    radius: getMarkerRadius(location),
    color: markerColor,
    fillColor: markerColor,
        weight: 1.4,
        opacity: 0.95,
    });

    marker.bindPopup(`
    <strong>${location.name}</strong>
    Location type: ${location.typeLabel}<br>
    Workers: ${location.workers}<br>
    Latitude: ${Number(location.lat).toFixed(6)}<br>
    Longitude: ${Number(location.lon).toFixed(6)}
  `);

    marker.bindTooltip(`${location.name}<br>${location.workers} workers`, {
        direction: "top",
        offset: [0, -6],
        opacity: 0.95,
    });

    return marker;
}

function buildLocations(data) {
    const locations = [];

    const factoryLocation = {
        id: "factory",
        name: "Logs & Lumber Ltd",
        type: "factory",
        lat: 6.673222,
        lon: -1.608833,
        color: "#ef4444",
        workers: 1,
        typeLabel: "Factory",
    };

    locations.push(factoryLocation);

    const nodes = Array.isArray(data?.nodes) ? data.nodes : [];
    nodes.forEach((node) => {
        if (!isValidCoordinate(node.lat, node.lon)) {
            return;
        }

        locations.push({
            ...node,
            lat: Number(node.lat),
            lon: Number(node.lon),
            workers: Number(node.workers) || 1,
            typeLabel: getLocationLabel(node.color),
            color: node.color || "blue",
        });
    });

    return locations;
}

function initMap() {
    map = L.map("map", {
        center: DEFAULT_VIEW,
        zoom: DEFAULT_ZOOM,
        zoomControl: true,
        preferCanvas: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
        subdomains: "abcd",
    }).addTo(map);

    markerCluster = L.markerClusterGroup({
        chunkedLoading: true,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true,
        removeOutsideVisibleBounds: true,
        maxClusterRadius: 60,
    });

    map.addLayer(markerCluster);
}

function renderLocations(locations) {
    const factoryLocation = locations.find((location) => location.id === "factory");
    if (factoryLocation) {
        factoryMarker = createFactoryMarker(factoryLocation);
        map.addLayer(factoryMarker);
    }

    locations.filter((location) => location.id !== "factory").forEach((location) => {
        markerCluster.addLayer(createMarker(location));
    });

    const allLayers = factoryMarker ? [markerCluster, factoryMarker] : [markerCluster];
    const featureGroup = L.featureGroup(allLayers);
    const bounds = featureGroup.getBounds();
    if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [20, 20] });
    }
}

async function loadData() {
    try {
        const response = await fetch(DATA_URL, { cache: "no-store" });
        if (!response.ok) {
            throw new Error(`Unable to load ${DATA_URL}`);
        }

        const text = await response.text();
        const sanitizedText = text.replace(/\bNaN\b/g, "null");
        const data = JSON.parse(sanitizedText);
        const locations = buildLocations(data);
        renderLocations(locations);
    } catch (error) {
        console.error("Failed to load commuting data", error);
    }
}

function handleViewport() {
    map.invalidateSize();
}

window.addEventListener("load", () => {
    initMap();
    loadData();
    window.addEventListener("resize", handleViewport);
    setTimeout(handleViewport, 150);
});
