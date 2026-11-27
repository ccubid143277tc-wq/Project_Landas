import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import WebView, {
    type WebViewMessageEvent,
    type WebViewProps,
} from 'react-native-webview';
import { SATELLITE_SOURCE } from '../constants/mapImagery';

type HikeMapLocation = {
    latitude: number;
    longitude: number;
};

type HikePhotoPin = HikeMapLocation & {
    id: number;
    thumbnail: string;
};

type HikeMapPreviewProps = {
    location: HikeMapLocation | null;
    photoPins: HikePhotoPin[];
    routePoints: HikeMapLocation[];
    onOpenMap: () => void;
    onPhotoPress: (photoId: number) => void;
    expanded?: boolean;
};

type HikeMapMessage = {
    type: 'ready' | 'map-error' | 'photo-selected';
    photoId?: number;
};

const mapHtmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css" />
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: #dce5d2; }
    .maplibregl-ctrl-attrib { font-size: 9px; }
    .hiker-marker { box-sizing: border-box; width: 18px; height: 18px; border: 3px solid #fff; border-radius: 50%; background: #2786ff; box-shadow: 0 2px 10px rgba(0,0,0,.55); }
    .photo-marker { box-sizing: border-box; position: relative; width: 42px; height: 50px; display: flex; align-items: flex-start; justify-content: center; }
    .photo-marker::after { content: ''; position: absolute; z-index: 0; bottom: 0; left: 15px; width: 12px; height: 12px; background: #fff; clip-path: polygon(0 0, 100% 0, 50% 100%); }
    .photo-marker img { box-sizing: border-box; position: relative; z-index: 1; width: 40px; height: 40px; object-fit: cover; border: 2px solid #fff; border-radius: 10px; background: #e97124; box-shadow: 0 2px 10px rgba(0,0,0,.5); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script type="module">
    import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs';
    const initialCenter = __INITIAL_CENTER__;
    let hikerMarker;
    let hasCenteredOnHiker = false;
    const routeCoordinates = [];
    let photoMarkers = [];
    const send = (message) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    };
    const map = new maplibregl.Map({
      container: 'map',
      center: initialCenter,
      zoom: 13,
      minZoom: 4,
      maxZoom: 18,
      attributionControl: true,
      style: {
        version: 8,
        sources: {
          satellite: ${JSON.stringify(SATELLITE_SOURCE)}
        },
        layers: [
          { id: 'satellite-layer', type: 'raster', source: 'satellite' }
        ]
      }
    });
    const updateRoute = () => {
      const source = map.getSource('hike-route');
      if (!source) return;
      source.setData({
        type: 'FeatureCollection',
        features: routeCoordinates.length < 2 ? [] : [{
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: routeCoordinates }
        }]
      });
    };
    map.on('load', () => {
      map.addSource('hike-route', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
      map.addLayer({
        id: 'hike-route-line',
        type: 'line',
        source: 'hike-route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#19f000', 'line-width': 5, 'line-opacity': 0.9 }
      });
      send({ type: 'ready' });
    });
    map.on('error', (event) => {
      if (event && event.error) send({ type: 'map-error' });
    });
    window.setHikerLocation = (latitude, longitude) => {
      const point = [longitude, latitude];
      if (!hikerMarker) {
        const element = document.createElement('div');
        element.className = 'hiker-marker';
        hikerMarker = new maplibregl.Marker({ element, anchor: 'center' })
          .setLngLat(point)
          .addTo(map);
      } else {
        hikerMarker.setLngLat(point);
      }
      if (!hasCenteredOnHiker) {
        hasCenteredOnHiker = true;
        map.flyTo({ center: point, zoom: 15, duration: 500 });
      } else {
        map.easeTo({ center: point, duration: 450 });
      }
    };
    window.clearHikerLocation = () => {
      if (hikerMarker) hikerMarker.remove();
      hikerMarker = null;
      hasCenteredOnHiker = false;
      map.flyTo({ center: initialCenter, zoom: 13, duration: 350 });
    };
    window.appendHikePoints = (points) => {
      routeCoordinates.push(...points);
      updateRoute();
    };
    window.clearHikeRoute = () => {
      routeCoordinates.length = 0;
      updateRoute();
    };
    window.setPhotoPins = (pins) => {
      photoMarkers.forEach((marker) => marker.remove());
      photoMarkers = pins.map((pin, index) => {
        const element = document.createElement('div');
        element.className = 'photo-marker';
        element.setAttribute('role', 'button');
        element.setAttribute('aria-label', 'Open trail photo ' + (index + 1));
        const image = document.createElement('img');
        image.src = pin.thumbnail;
        image.alt = 'Trail photo ' + (index + 1);
        element.appendChild(image);
        element.addEventListener('click', () => send({ type: 'photo-selected', photoId: pin.id }));
        return new maplibregl.Marker({ element, anchor: 'bottom' })
          .setLngLat([pin.longitude, pin.latitude])
          .setPopup(new maplibregl.Popup({ offset: 16 }).setText('Trail photo ' + (index + 1)))
          .addTo(map);
      });
    };
  </script>
</body>
</html>`;

const HikeMapPreview = ({
    location,
    photoPins,
    routePoints,
    onOpenMap,
    onPhotoPress,
    expanded = false,
}: HikeMapPreviewProps) => {
    const { colors } = useTheme();
    const mapRef = useRef<WebView<WebViewProps>>(null);
    const [initialLocation] = useState(location);
    const mapHtml = useMemo(
        () =>
            mapHtmlTemplate.replace(
                '__INITIAL_CENTER__',
                JSON.stringify(
                    initialLocation
                        ? [initialLocation.longitude, initialLocation.latitude]
                        : [125.5493518, 7.5885859],
                ),
            ),
        [initialLocation],
    );
    const [mapReady, setMapReady] = useState(false);
    const [mapError, setMapError] = useState(false);
    const syncedRouteCount = useRef(0);

    useEffect(() => {
        if (Platform.OS === 'web' || !mapReady) {
            return;
        }

        if (location) {
            mapRef.current?.injectJavaScript(
                `window.setHikerLocation(${location.latitude}, ${location.longitude}); true;`,
            );
        } else {
            mapRef.current?.injectJavaScript('window.clearHikerLocation(); true;');
        }
    }, [location, mapReady]);

    useEffect(() => {
        if (Platform.OS === 'web' || !mapReady) {
            return;
        }

        if (routePoints.length < syncedRouteCount.current) {
            mapRef.current?.injectJavaScript('window.clearHikeRoute(); true;');
            syncedRouteCount.current = 0;
        }

        const newPoints = routePoints.slice(syncedRouteCount.current).map(
            ({ latitude, longitude }) => [longitude, latitude],
        );
        if (newPoints.length > 0) {
            mapRef.current?.injectJavaScript(
                `window.appendHikePoints(${JSON.stringify(newPoints)}); true;`,
            );
            syncedRouteCount.current = routePoints.length;
        }
    }, [routePoints, mapReady]);

    useEffect(() => {
        if (Platform.OS === 'web' || !mapReady) {
            return;
        }

        const markers = photoPins.map(({ id, latitude, longitude, thumbnail }) => ({
            id,
            latitude,
            longitude,
            thumbnail,
        }));
        mapRef.current?.injectJavaScript(
            `window.setPhotoPins(${JSON.stringify(markers)}); true;`,
        );
    }, [photoPins, mapReady]);

    const handleMapMessage = (event: WebViewMessageEvent) => {
        let message: HikeMapMessage;
        try {
            message = JSON.parse(event.nativeEvent.data) as HikeMapMessage;
        } catch {
            setMapError(true);
            return;
        }

        if (message.type === 'ready') {
            setMapReady(true);
            setMapError(false);
        } else if (message.type === 'map-error') {
            setMapError(true);
        } else if (
            message.type === 'photo-selected' &&
            typeof message.photoId === 'number' &&
            Number.isInteger(message.photoId)
        ) {
            onPhotoPress(message.photoId);
        }
    };

    return (
        <View style={expanded && styles.expandedContainer}>
            <View style={[styles.mapFrame, expanded && styles.expandedMapFrame, { borderColor: colors.border }]}>
                {Platform.OS === 'web' || !location ? (
                    <View style={[styles.webFallback, { backgroundColor: colors.elevatedSurface }]}>
                        <Text style={[styles.webFallbackTitle, { color: colors.foreground }]}>
                            {!location ? 'Waiting for GPS' : Platform.OS === 'web' ? 'GPS map preview' : 'Loading your map'}
                        </Text>
                        <Text style={[styles.webFallbackBody, { color: colors.secondary }]}>
                            {!location
                                ? 'Find your current place or start hiking to show the map around you.'
                                : Platform.OS === 'web'
                                    ? 'Satellite map imagery is available in the mobile app.'
                                    : 'Loading satellite imagery around your current location.'}
                        </Text>
                    </View>
                ) : (
                    <WebView<WebViewProps>
                        ref={mapRef}
                        accessibilityLabel="Satellite map centered on your current location with your recorded hiking route"
                        allowFileAccess={false}
                        domStorageEnabled
                        javaScriptEnabled
                        onError={() => setMapError(true)}
                        onMessage={handleMapMessage}
                        originWhitelist={['*']}
                        source={{ html: mapHtml, baseUrl: 'https://landas.app' }}
                        style={styles.map}
                    />
                )}
                {location && !expanded && (
                    <View pointerEvents="box-none" style={styles.expandOverlay}>
                        <Pressable
                            accessibilityHint="Opens the full interactive trail map"
                            accessibilityLabel="Expand trail map"
                            accessibilityRole="button"
                            onPress={onOpenMap}
                            style={[styles.expandButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        >
                            <Text style={[styles.expandButtonText, { color: colors.foreground }]}>EXPAND MAP</Text>
                            <Text style={[styles.expandButtonIcon, { color: colors.accent }]}>↗</Text>
                        </Pressable>
                    </View>
                )}
                <View
                    pointerEvents="none"
                    style={[
                        styles.mapBadge,
                        expanded && styles.expandedMapBadge,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                >
                    <View
                        style={[
                            styles.mapBadgeDot,
                            { backgroundColor: location ? colors.accent : colors.muted },
                        ]}
                    />
                    <Text style={[styles.mapBadgeText, { color: colors.foreground }]}>
                        {location ? 'GPS LOCATION' : 'WAITING FOR GPS'}
                    </Text>
                </View>
                {mapError && (
                    <View pointerEvents="none" style={[styles.mapError, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.mapErrorText, { color: colors.secondary }]}>
                            Map imagery could not load. Check your connection.
                        </Text>
                    </View>
                )}
            </View>
            {!expanded && (
                <Text style={[styles.mapNote, { color: colors.muted }]}>
                    {Platform.OS === 'web'
                        ? 'Interactive trail and photo pins are available in the mobile app.'
                        : 'GPS trail appears while recording · photo pins show your snapshots.'}
                </Text>
            )}
        </View>
    );
};

export default HikeMapPreview;

const styles = StyleSheet.create({
    mapFrame: {
        height: 280,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 16,
        backgroundColor: '#101310',
    },
    expandedContainer: {
        flex: 1,
    },
    expandedMapFrame: {
        flex: 1,
        height: undefined,
        minHeight: 0,
        borderWidth: 0,
        borderRadius: 0,
    },
    map: {
        flex: 1,
        backgroundColor: '#101310',
    },
    expandOverlay: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        alignItems: 'flex-end',
        justifyContent: 'flex-end',
        padding: 10,
    },
    expandButton: {
        minHeight: 34,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderRadius: 17,
    },
    expandButtonText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    expandButtonIcon: {
        fontSize: 13,
        fontWeight: '700',
    },
    webFallback: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    webFallbackTitle: {
        fontSize: 14,
        fontWeight: '800',
    },
    webFallbackBody: {
        marginTop: 6,
        fontSize: 11,
        lineHeight: 16,
        textAlign: 'center',
    },
    mapBadge: {
        position: 'absolute',
        top: 10,
        left: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 9,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 13,
    },
    expandedMapBadge: {
        top: 66,
    },
    mapBadgeDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    mapBadgeText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    mapError: {
        position: 'absolute',
        right: 12,
        bottom: 12,
        left: 12,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 8,
    },
    mapErrorText: {
        fontSize: 10,
        textAlign: 'center',
    },
    mapNote: {
        marginTop: 7,
        fontSize: 9,
        lineHeight: 14,
    },
});
