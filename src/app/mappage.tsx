import * as Location from 'expo-location';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Image,
    ImageBackground,
    Linking,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView, {
    type WebViewMessageEvent,
    type WebViewProps,
} from 'react-native-webview';
import { SATELLITE_SOURCE } from '../constants/mapImagery';
import { radius, spacing } from '../constants/designTokens';
import { useTheme } from '../contexts/ThemeContext';
import {
    loadTrailHazardReports,
    type TrailHazardReport,
} from '../utils/trailHazards';

const SUMMIT = { latitude: 7.5885859, longitude: 125.5493518 } as const;
type HikePhotoPin = {
    id: number;
    uri: string;
    thumbnail: string;
    latitude: number;
    longitude: number;
};

const isHikePhotoPin = (value: unknown): value is HikePhotoPin => {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const photo = value as Record<string, unknown>;
    return (
        typeof photo.id === 'number' &&
        Number.isInteger(photo.id) &&
        typeof photo.uri === 'string' &&
        (photo.uri.startsWith('file://') ||
            photo.uri.startsWith('content://') ||
            photo.uri.startsWith('blob:')) &&
        typeof photo.thumbnail === 'string' &&
        photo.thumbnail.startsWith('data:image/jpeg;base64,') &&
        photo.thumbnail.length <= 50000 &&
        typeof photo.latitude === 'number' &&
        Number.isFinite(photo.latitude) &&
        photo.latitude >= -90 &&
        photo.latitude <= 90 &&
        typeof photo.longitude === 'number' &&
        Number.isFinite(photo.longitude) &&
        photo.longitude >= -180 &&
        photo.longitude <= 180
    );
};

const openTerrainMapUrl = (
    latitude: number = SUMMIT.latitude,
    longitude: number = SUMMIT.longitude,
) =>
    `https://opentopomap.org/#map=14/${latitude}/${longitude}`;

const MAP_STYLES = ['satellite', 'topographic', 'street'] as const;
type MapStyle = (typeof MAP_STYLES)[number];

const MAP_STYLE_LABELS: Record<MapStyle, string> = {
    satellite: 'SAT',
    topographic: 'TOPO',
    street: 'STREET',
};

const mapHtmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css" />
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: #dce5d2; }
    .maplibregl-ctrl-logo { margin: 0 0 8px 8px !important; }
    .user-marker { box-sizing: border-box; width: 16px; height: 16px; border: 3px solid #fff; border-radius: 50%; background: #2786ff; box-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .photo-marker { box-sizing: border-box; position: relative; width: 42px; height: 50px; display: flex; align-items: flex-start; justify-content: center; }
    .photo-marker::after { content: ''; position: absolute; z-index: 0; bottom: 0; left: 15px; width: 12px; height: 12px; background: #fff; clip-path: polygon(0 0, 100% 0, 50% 100%); }
    .photo-marker img { box-sizing: border-box; position: relative; z-index: 1; width: 40px; height: 40px; object-fit: cover; border: 2px solid #fff; border-radius: 10px; background: #e97124; box-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .hazard-marker { box-sizing: border-box; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; border: 3px solid #fff; border-radius: 50% 50% 50% 8px; background: #e97124; color: #fff; font: 900 18px -apple-system, BlinkMacSystemFont, sans-serif; transform: rotate(-45deg); box-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .hazard-marker span { transform: rotate(45deg); }
    .hazard-popup { min-width: 160px; max-width: 220px; }
    .hazard-popup-title { margin: 0 0 7px; color: #182018; font-size: 12px; font-weight: 800; }
    .hazard-popup-photos { display: flex; gap: 5px; margin-bottom: 7px; }
    .hazard-popup-photos img { width: 54px; height: 54px; object-fit: cover; border-radius: 7px; }
    .hazard-popup-description { margin: 0; color: #4B554A; font-size: 10px; line-height: 14px; }
    .maplibregl-popup-content { padding: 10px 12px; border-radius: 10px; font: 600 12px -apple-system, BlinkMacSystemFont, sans-serif; }
    .maplibregl-popup-close-button { padding: 4px 7px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script type="module">
    import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs';
    const peak = [125.5493518, 7.5885859];
    const initialCenter = __MAP_CENTER__;
    const initialZoom = __MAP_ZOOM__;
    let terrainEnabled = true;
    let mapStyle = 'satellite';
    let userMarker;
    let photoMarkers = [];
    const send = (message) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    };
    const map = new maplibregl.Map({
      container: 'map',
      center: initialCenter,
      zoom: initialZoom,
      pitch: 62,
      bearing: 24,
      maxPitch: 80,
      minZoom: 4,
      maxZoom: 18,
      attributionControl: true,
      style: {
        version: 8,
        sources: {
          satellite: ${JSON.stringify(SATELLITE_SOURCE)},
          topographic: {
            type: 'raster',
            tiles: ['https://a.tile.opentopomap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 17,
            attribution: '© OpenStreetMap contributors · SRTM | © OpenTopoMap (CC-BY-SA)'
          },
          street: {
            type: 'raster',
            tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© OpenStreetMap contributors'
          },
          terrain: {
            type: 'raster-dem',
            url: 'https://tiles.mapterhorn.com/tilejson.json',
            tileSize: 512,
            encoding: 'terrarium',
            attribution: '© Mapterhorn'
          }
        },
        layers: [
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite',
            layout: { visibility: mapStyle === 'satellite' ? 'visible' : 'none' }
          },
          { id: 'topographic-layer', type: 'raster', source: 'topographic', layout: { visibility: 'none' } },
          { id: 'street-layer', type: 'raster', source: 'street', layout: { visibility: 'none' } },
          {
            id: 'terrain-hillshade',
            type: 'hillshade',
            source: 'terrain',
            paint: { 'hillshade-exaggeration': 0.25 },
            layout: { visibility: 'visible' }
          }
        ]
      }
    });
    map.on('load', () => {
      map.setTerrain({ source: 'terrain', exaggeration: 1.15 });
      send({ type: 'ready' });
    });
    map.on('error', (event) => {
      if (event && event.error) send({ type: 'map-error', message: event.error.message });
    });
    window.setMapStyle = (style) => {
      mapStyle = style;
      map.setLayoutProperty('satellite-layer', 'visibility', mapStyle === 'satellite' ? 'visible' : 'none');
      map.setLayoutProperty('topographic-layer', 'visibility', mapStyle === 'topographic' ? 'visible' : 'none');
      map.setLayoutProperty('street-layer', 'visibility', mapStyle === 'street' ? 'visible' : 'none');
    };
    window.setTerrainMode = (enabled) => {
      terrainEnabled = Boolean(enabled);
      map.setTerrain(terrainEnabled ? { source: 'terrain', exaggeration: 1.15 } : null);
      map.easeTo({ pitch: terrainEnabled ? 62 : 0, bearing: terrainEnabled ? 24 : 0, duration: 450 });
    };
    window.zoomMap = (delta) => map.zoomTo(map.getZoom() + delta, { duration: 250 });
    window.centerDestination = () => map.flyTo({ center: peak, zoom: 12, pitch: terrainEnabled ? 62 : 0 });
    window.showUserLocation = (latitude, longitude) => {
      const point = [longitude, latitude];
      if (userMarker) userMarker.remove();
      const element = document.createElement('div');
      element.className = 'user-marker';
      userMarker = new maplibregl.Marker({ element, anchor: 'center' }).setLngLat(point).addTo(map);
      map.flyTo({ center: point, zoom: 14, pitch: terrainEnabled ? 62 : 0 });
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
          .addTo(map);
      });
    };
    let hazardMarkers = [];
    const hazardColors = {
      'Trail obstruction': '#EA580C',
      'Landslide or rockfall': '#DC2626',
      'Flooding': '#2563EB',
      'Damaged trail or bridge': '#CA8A04',
      'Wildlife': '#7E22CE',
      'Other': '#475569'
    };
    window.setHazardReports = (reports) => {
      hazardMarkers.forEach((marker) => marker.remove());
      hazardMarkers = reports.map((report) => {
        const element = document.createElement('div');
        element.className = 'hazard-marker';
        element.style.backgroundColor = hazardColors[report.category] || hazardColors.Other;
        element.setAttribute('role', 'img');
        element.setAttribute('aria-label', report.category + ' hazard');
        element.innerHTML = '<span>!</span>';
        const popupContent = document.createElement('div');
        popupContent.className = 'hazard-popup';
        const title = document.createElement('h3');
        title.className = 'hazard-popup-title';
        title.textContent = report.category;
        popupContent.appendChild(title);
        const photos = document.createElement('div');
        photos.className = 'hazard-popup-photos';
        (report.photoThumbnails || []).forEach((thumbnail, index) => {
          const image = document.createElement('img');
          image.src = thumbnail;
          image.alt = 'Hazard photo ' + (index + 1);
          photos.appendChild(image);
        });
        if (photos.childElementCount > 0) popupContent.appendChild(photos);
        const description = document.createElement('p');
        description.className = 'hazard-popup-description';
        description.textContent = report.description;
        popupContent.appendChild(description);
        return new maplibregl.Marker({ element, anchor: 'bottom' })
          .setLngLat([report.longitude, report.latitude])
          .setPopup(new maplibregl.Popup({ offset: 14 }).setDOMContent(popupContent))
          .addTo(map);
      });
    };
  </script>
</body>
</html>`;

type MapMessage = {
    type: 'ready' | 'map-error' | 'photo-selected';
    photoId?: number;
    message?: string;
};

const MapPage = () => {
    const { colors } = useTheme();
    const {
        latitude: latitudeParam,
        longitude: longitudeParam,
        place: placeParam,
        photos: photosParam,
    } = useLocalSearchParams<{
        latitude?: string;
        longitude?: string;
        place?: string;
        photos?: string;
    }>();
    const photoPins = useMemo(() => {
        if (!photosParam) {
            return [];
        }

        try {
            const parsed: unknown = JSON.parse(photosParam);
            return Array.isArray(parsed)
                ? parsed.filter(isHikePhotoPin).slice(0, 100)
                : [];
        } catch {
            return [];
        }
    }, [photosParam]);
    const hikeLocation = useMemo(() => {
        const latitude = Number(latitudeParam);
        const longitude = Number(longitudeParam);
        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return null;
        }

        return { latitude, longitude };
    }, [latitudeParam, longitudeParam]);
    const placeName = placeParam || (hikeLocation ? 'Your current location' : 'Mount Megatong');
    const mapHtml = useMemo(
        () =>
            mapHtmlTemplate
                .replace(
                    '__MAP_CENTER__',
                    JSON.stringify(
                        hikeLocation
                            ? [hikeLocation.longitude, hikeLocation.latitude]
                            : [SUMMIT.longitude, SUMMIT.latitude],
                    ),
                )
                .replace('__MAP_ZOOM__', hikeLocation ? '14' : '12'),
        [hikeLocation],
    );
    const mapRef = useRef<WebView<WebViewProps>>(null);
    const [mapReady, setMapReady] = useState(false);
    const [mapError, setMapError] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [locationMessage, setLocationMessage] = useState('');
    const [mapStyle, setMapStyle] = useState<MapStyle>('satellite');
    const [terrainEnabled, setTerrainEnabled] = useState(true);
    const [userLocation, setUserLocation] = useState<Location.LocationObjectCoords | null>(null);
    const [selectedPhoto, setSelectedPhoto] = useState<HikePhotoPin | null>(null);
    const [failedPhotoId, setFailedPhotoId] = useState<number | null>(null);
    const [hazardReports, setHazardReports] = useState<TrailHazardReport[]>([]);

    useFocusEffect(
        useCallback(() => {
            let isActive = true;
            loadTrailHazardReports()
                .then((reports) => {
                    if (isActive) {
                        setHazardReports(reports);
                    }
                })
                .catch((error: unknown) => {
                    if (isActive) {
                        Alert.alert(
                            'Hazard reports could not be loaded',
                            error instanceof Error ? error.message : 'Saved reports are unavailable.',
                        );
                    }
                });

            return () => {
                isActive = false;
            };
        }, []),
    );

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady && hikeLocation) {
            mapRef.current?.injectJavaScript(
                `window.showUserLocation(${hikeLocation.latitude}, ${hikeLocation.longitude}); true;`,
            );
        }
    }, [hikeLocation, mapReady]);

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady && userLocation) {
            mapRef.current?.injectJavaScript(
                `window.showUserLocation(${userLocation.latitude}, ${userLocation.longitude}); true;`,
            );
        }
    }, [mapReady, userLocation]);

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady) {
            mapRef.current?.injectJavaScript(`window.setTerrainMode(${terrainEnabled}); true;`);
        }
    }, [mapReady, terrainEnabled]);

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady) {
            mapRef.current?.injectJavaScript(`window.setMapStyle('${mapStyle}'); true;`);
        }
    }, [mapReady, mapStyle]);

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady) {
            const markers = photoPins.map(({ id, latitude, longitude, thumbnail }) => ({
                id,
                latitude,
                longitude,
                thumbnail,
            }));
            mapRef.current?.injectJavaScript(
                `window.setPhotoPins(${JSON.stringify(markers)}); true;`,
            );
        }
    }, [mapReady, photoPins]);

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady) {
            const markers = hazardReports.map(({ id, category, description, latitude, longitude, photoThumbnails }) => ({
                id,
                category,
                description,
                latitude,
                longitude,
                photoThumbnails: photoThumbnails ?? [],
            }));
            mapRef.current?.injectJavaScript(
                `window.setHazardReports(${JSON.stringify(markers)}); true;`,
            );
        }
    }, [hazardReports, mapReady]);

    const handleMapMessage = (event: WebViewMessageEvent) => {
        let message: MapMessage;
        try {
            message = JSON.parse(event.nativeEvent.data) as MapMessage;
        } catch {
            return;
        }

        if (message.type === 'ready') {
            setMapReady(true);
            setMapError(false);
        } else if (message.type === 'map-error') {
            setMapError(true);
        } else if (message.type === 'photo-selected' && Number.isInteger(message.photoId)) {
            const photo = photoPins.find((item) => item.id === message.photoId);
            if (photo) {
                setFailedPhotoId(null);
                setSelectedPhoto(photo);
            }
        }
    };

    const openMap = async (latitude?: number, longitude?: number) => {
        try {
            await Linking.openURL(openTerrainMapUrl(latitude, longitude));
        } catch (error) {
            const message = error instanceof Error ? error.message : 'The map link could not be opened.';
            Alert.alert('Unable to open map', message);
        }
    };

    const showMyLocation = async () => {
        setIsLocating(true);
        setLocationMessage('Requesting location access…');
        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                setLocationMessage('Location access is off. You can still browse the summit map.');
                return;
            }

            const currentPosition = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });
            setUserLocation(currentPosition.coords);
            setLocationMessage('Your current location is shown on the map.');

            if (Platform.OS === 'web') {
                await openMap(currentPosition.coords.latitude, currentPosition.coords.longitude);
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Your current location is unavailable.';
            setLocationMessage('Could not get a location fix. Check device location services and try again.');
            Alert.alert('Unable to get location', message);
        } finally {
            setIsLocating(false);
        }
    };

    const handleCenter = () => {
        const location = userLocation ?? hikeLocation;
        if (Platform.OS === 'web' && location) {
            void openMap(location.latitude, location.longitude);
            return;
        }

        if (location) {
            mapRef.current?.injectJavaScript(
                `window.showUserLocation(${location.latitude}, ${location.longitude}); true;`,
            );
        } else {
            mapRef.current?.injectJavaScript('window.centerDestination(); true;');
        }
    };

    const cycleMapStyle = () => {
        const currentIndex = MAP_STYLES.indexOf(mapStyle);
        setMapStyle(MAP_STYLES[(currentIndex + 1) % MAP_STYLES.length]);
    };

    const retryMap = () => {
        setMapError(false);
        setMapReady(false);
        mapRef.current?.reload();
    };

    const reportHazard = () => {
        const location = userLocation ?? hikeLocation;
        router.push({
            pathname: '/hazard_report',
            params: location
                ? {
                      latitude: String(location.latitude),
                      longitude: String(location.longitude),
                  }
                : {},
        });
    };


    return (
        <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <View style={[styles.page, { backgroundColor: colors.background }]}>
                <View style={[
                    styles.header,
                    {
                        backgroundColor: colors.elevatedSurface,
                        borderColor: colors.border,
                        borderBottomColor: colors.border,
                    },
                ]}>
                    <Pressable
                        accessibilityLabel={hikeLocation ? 'Back to hike' : 'Back to home'}
                        accessibilityRole="button"
                        onPress={() =>
                            hikeLocation ? router.back() : router.replace('/homepage')
                        }
                        style={[
                            styles.backButton,
                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                        ]}
                    >
                        <Text style={[styles.backArrow, { color: colors.foreground }]}>‹</Text>
                    </Pressable>
                    <View style={styles.headerCopy}>
                        <Text style={[styles.headerTitle, { color: colors.foreground }]}>TRAIL MAP</Text>
                        <Text
                            numberOfLines={1}
                            style={[styles.headerSubtitle, { color: colors.muted }]}
                        >
                            {placeName.toUpperCase()}
                        </Text>
                    </View>
                    <Pressable
                        accessibilityLabel={
                            userLocation || hikeLocation
                                ? 'Center map on your current location'
                                : 'Center map on Mount Megatong'
                        }
                        accessibilityRole="button"
                        onPress={handleCenter}
                        style={[
                            styles.centerButton,
                            { backgroundColor: colors.accent, borderColor: colors.accent },
                        ]}
                    >
                        <Text style={[styles.centerButtonText, { color: '#FFFFFF' }]}>⌖</Text>
                    </Pressable>
                </View>

                <View style={styles.mapArea}>
                    {Platform.OS === 'web' ? (
                        hikeLocation ? (
                            <View
                                style={[
                                    styles.webMapFallback,
                                    { backgroundColor: colors.elevatedSurface },
                                ]}
                            >
                                <View style={styles.webMapOverlay}>
                                    <View style={styles.webPin}>
                                        <Text style={styles.webPinText}>⌖</Text>
                                    </View>
                                    <Text style={styles.webMapTitle}>{placeName}</Text>
                                    <Text style={styles.webMapText}>
                                        Your GPS position from the hike page. Open it on a topographic map to see the surrounding area.
                                    </Text>
                                    <Pressable
                                        accessibilityRole="button"
                                        onPress={() =>
                                            openMap(hikeLocation.latitude, hikeLocation.longitude)
                                        }
                                        style={styles.webMapButton}
                                    >
                                        <Text style={styles.webMapButtonText}>OPEN CURRENT LOCATION ↗</Text>
                                    </Pressable>
                                </View>
                            </View>
                        ) : (
                            <ImageBackground
                                accessibilityLabel="Mountain landscape"
                                imageStyle={styles.webMapImage}
                                resizeMode="cover"
                                source={require('../../assets/images/Starting_page2.jpg')}
                                style={styles.webMapFallback}
                            >
                            <View style={styles.webMapOverlay}>
                                <View style={styles.webPin}>
                                    <Text style={styles.webPinText}>⌖</Text>
                                </View>
                                <Text style={styles.webMapText}>
                                    {hikeLocation
                                        ? 'Your hike GPS location is ready to open on a topographic map.'
                                        : 'Open the summit on a topographic map. Satellite and 3D are available in the mobile app.'}
                                </Text>
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() =>
                                        openMap(
                                            (userLocation ?? hikeLocation)?.latitude,
                                            (userLocation ?? hikeLocation)?.longitude,
                                        )
                                    }
                                    style={styles.webMapButton}
                                >
                                    <Text style={styles.webMapButtonText}>OPEN TOPOGRAPHIC MAP ↗</Text>
                                </Pressable>
                            </View>
                            </ImageBackground>
                        )
                    ) : (
                        <WebView<WebViewProps>
                            ref={mapRef}
                            accessibilityLabel={`Interactive 3D map centered on ${placeName}`}
                            allowFileAccess={false}
                            domStorageEnabled
                            javaScriptEnabled
                            onError={() => setMapError(true)}
                            onHttpError={() => setMapError(true)}
                            onMessage={handleMapMessage}
                            originWhitelist={['*']}
                            source={{ html: mapHtml, baseUrl: 'https://landas.app' }}
                            style={styles.map}
                        />
                    )}

                    {Platform.OS !== 'web' && (
                        <View
                            accessibilityLiveRegion="polite"
                            style={[styles.mapStatus, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        >
                            <View
                                style={[
                                    styles.mapStatusDot,
                                    { backgroundColor: mapError ? '#B42318' : mapReady ? colors.accent : '#B7791F' },
                                ]}
                            />
                            <Text style={[styles.mapStatusText, { color: colors.foreground }]}>
                                {mapError ? 'MAP DATA UNAVAILABLE' : mapReady ? 'MAP READY' : 'LOADING MAP'}
                            </Text>
                        </View>
                    )}
                    {locationMessage ? (
                        <View
                            accessibilityLiveRegion="polite"
                            style={[styles.locationMessage, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        >
                            <Text style={[styles.locationMessageText, { color: colors.secondary }]}>{locationMessage}</Text>
                        </View>
                    ) : null}
                    {mapError && Platform.OS !== 'web' ? (
                        <View
                            accessibilityLiveRegion="polite"
                            style={[styles.mapOfflineCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        >
                            <Text style={[styles.mapOfflineTitle, { color: colors.foreground }]}>Map data is unavailable</Text>
                            <Text style={[styles.mapOfflineBody, { color: colors.secondary }]}>Check your connection and retry, or open a topographic map outside Landas.</Text>
                            <View style={styles.mapOfflineActions}>
                                <Pressable accessibilityRole="button" onPress={retryMap} style={[styles.mapOfflineButton, { backgroundColor: colors.accent }]}>
                                    <Text style={[styles.mapOfflineButtonText, { color: colors.accentText }]}>RETRY</Text>
                                </Pressable>
                                <Pressable accessibilityRole="button" onPress={() => void openMap()} style={[styles.mapOfflineButton, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}>
                                    <Text style={[styles.mapOfflineButtonText, { color: colors.foreground }]}>OPEN MAP</Text>
                                </Pressable>
                            </View>
                        </View>
                    ) : null}

                    {Platform.OS !== 'web' && (
                        <>
                            <View style={styles.mapControls}>
                                <Pressable
                                    accessibilityLabel={`Change map layer. Current layer: ${mapStyle}`}
                                    accessibilityRole="button"
                                    accessibilityHint={`Cycles between ${MAP_STYLES.map((style) => MAP_STYLE_LABELS[style]).join(', ')} map layers`}
                                    onPress={cycleMapStyle}
                                    style={styles.layerButton}
                                >
                                    <Image
                                        source={require('../../assets/images/tabIcons/icons8-paper-map-50.png')}
                                        style={styles.mapControlIcon}
                                    />
                                    <View style={styles.mapControlBadge}>
                                        <Text style={styles.mapControlBadgeText}>2</Text>
                                    </View>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel={
                                        terrainEnabled ? 'Switch to flat 2D map' : 'Switch to 3D terrain'
                                    }
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: terrainEnabled }}
                                    onPress={() => setTerrainEnabled(!terrainEnabled)}
                                    style={styles.mapControlButton}
                                >
                                    <Text style={styles.mapModeText}>
                                        {terrainEnabled ? '3D' : '2D'}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel={isLocating ? 'Finding your location' : 'Show my current location'}
                                    accessibilityRole="button"
                                    disabled={isLocating}
                                    onPress={showMyLocation}
                                    style={[styles.mapControlButton, isLocating && styles.disabledControl]}
                                >
                                    <Image
                                        source={require('../../assets/images/tabIcons/icons8-location-50.png')}
                                        style={styles.mapControlIcon}
                                    />
                                </Pressable>
                                <Pressable
                                    accessibilityLabel={
                                        userLocation || hikeLocation
                                            ? 'Center map on your current location'
                                            : 'Center map on Mount Megatong'
                                    }
                                    accessibilityRole="button"
                                    onPress={handleCenter}
                                    style={styles.mapControlButton}
                                >
                                    <Image
                                        source={require('../../assets/images/tabIcons/icons8-trail-50.png')}
                                        style={styles.mapControlIcon}
                                    />
                                </Pressable>
                            </View>
                        </>
                    )}
                    <Pressable
                        accessibilityLabel="Report a trail hazard"
                        accessibilityRole="button"
                        onPress={reportHazard}
                        style={styles.reportHazardButton}
                    >
                        <Text style={styles.reportHazardIcon}>!</Text>
                        <Text style={styles.reportHazardText}>REPORT</Text>
                    </Pressable>

                </View>

            </View>
            <Modal
                animationType="fade"
                onRequestClose={() => setSelectedPhoto(null)}
                transparent
                visible={selectedPhoto !== null}
            >
                <View style={styles.photoModalBackdrop}>
                    <Pressable
                        accessibilityLabel="Close trail photo"
                        accessibilityRole="button"
                        onPress={() => setSelectedPhoto(null)}
                        style={styles.photoModalClose}
                    >
                        <Text style={styles.photoModalCloseText}>×</Text>
                    </Pressable>
                    {selectedPhoto && (
                        <>
                            <Image
                                accessibilityLabel="Photo pinned to this hike"
                                onError={() => setFailedPhotoId(selectedPhoto.id)}
                                resizeMode="contain"
                                source={{
                                    uri:
                                        failedPhotoId === selectedPhoto.id
                                            ? selectedPhoto.thumbnail
                                            : selectedPhoto.uri,
                                }}
                                style={styles.photoModalImage}
                            />
                            <Text style={styles.photoModalTitle}>
                                TRAIL PHOTO {photoPins.findIndex((photo) => photo.id === selectedPhoto.id) + 1}
                            </Text>
                            <Text style={styles.photoModalCoordinates}>
                                {selectedPhoto.latitude.toFixed(5)}, {selectedPhoto.longitude.toFixed(5)}
                            </Text>
                        </>
                    )}
                </View>
            </Modal>
        </SafeAreaView>
    );
};

export default MapPage;

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#080A08',
    },
    page: {
        flex: 1,
        backgroundColor: '#080A08',
    },
    header: {
        position: 'absolute',
        top: 10,
        left: 10,
        right: 10,
        zIndex: 30,
        height: 64,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderRadius: 18,
        borderBottomWidth: 1,
        borderBottomColor: '#252B25',
        elevation: 8,
        shadowColor: '#000000',
        shadowOpacity: 0.28,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 5 },
    },
    backButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 14,
        backgroundColor: '#131713',
    },
    backArrow: {
        marginTop: -4,
        color: '#FFFFFF',
        fontSize: 29,
        lineHeight: 34,
    },
    headerCopy: {
        flex: 1,
        marginLeft: 12,
    },
    headerTitle: {
        color: '#F3F4F2',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.5,
    },
    headerSubtitle: {
        marginTop: 2,
        color: '#8D948B',
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 1,
    },
    centerButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#354333',
        borderRadius: 14,
        backgroundColor: '#141B13',
    },
    centerButtonText: {
        color: '#19F000',
        fontSize: 21,
    },
    mapArea: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        overflow: 'hidden',
        backgroundColor: '#DCE5D2',
    },
    map: {
        flex: 1,
        backgroundColor: '#DCE5D2',
    },
    mapLocationLabel: {
        position: 'absolute',
        top: 84,
        left: 16,
        height: 36,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
        borderRadius: 18,
        backgroundColor: 'rgba(9,12,9,0.78)',
    },
    labelDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#19F000',
    },
    mapLocationText: {
        color: '#F2F4F1',
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 0.7,
    },
    summitName: {
        alignSelf: 'flex-start',
        paddingVertical: 3,
        paddingHorizontal: 7,
        borderWidth: 1,
        borderRadius: 8,
    },
    mapStatus: {
        position: 'absolute',
        top: 84,
        left: 16,
        zIndex: 35,
        minHeight: 38,
        maxWidth: 205,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: radius.control,
        elevation: 4,
    },
    mapStatusDot: {
        width: 8,
        height: 8,
        borderRadius: radius.pill,
    },
    mapStatusText: {
        flexShrink: 1,
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.35,
    },
    locationMessage: {
        position: 'absolute',
        top: 130,
        left: 16,
        zIndex: 35,
        maxWidth: 220,
        paddingHorizontal: 11,
        paddingVertical: 9,
        borderWidth: 1,
        borderRadius: radius.control,
        elevation: 4,
    },
    locationMessageText: {
        fontSize: 11,
        lineHeight: 15,
    },
    mapOfflineCard: {
        position: 'absolute',
        right: 14,
        bottom: 96,
        left: 14,
        zIndex: 45,
        padding: spacing.card,
        borderWidth: 1,
        borderRadius: radius.card,
        elevation: 8,
    },
    mapOfflineTitle: {
        fontSize: 16,
        fontWeight: '800',
    },
    mapOfflineBody: {
        marginTop: 5,
        fontSize: 12,
        lineHeight: 17,
    },
    mapOfflineActions: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
    },
    mapOfflineButton: {
        flex: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 8,
        borderWidth: 1,
        borderColor: 'transparent',
        borderRadius: radius.control,
    },
    mapOfflineButtonText: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.35,
    },
    disabledControl: {
        opacity: 0.65,
    },
    mapControls: {
        position: 'absolute',
        top: 84,
        right: 16,
        zIndex: 40,
        alignItems: 'center',
        gap: 8,
        elevation: 10,
    },
    layerButton: {
        position: 'relative',
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#D5D9D2',
        borderRadius: 24,
        backgroundColor: '#FFFFFF',
        elevation: 3,
        shadowColor: '#000000',
        shadowOpacity: 0.18,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
    },
    mapControlButton: {
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#D5D9D2',
        borderRadius: 24,
        backgroundColor: '#FFFFFF',
        elevation: 3,
        shadowColor: '#000000',
        shadowOpacity: 0.18,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
    },
    mapControlIcon: {
        width: 23,
        height: 23,
        resizeMode: 'contain',
        tintColor: '#202820',
    },
    mapControlBadge: {
        position: 'absolute',
        top: -2,
        right: -2,
        width: 18,
        height: 18,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#FFFFFF',
        borderRadius: 9,
        backgroundColor: '#202820',
    },
    mapControlBadgeText: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '900',
    },
    mapModeText: {
        color: '#182018',
        fontSize: 13,
        fontWeight: '900',
    },
    reportHazardButton: {
        position: 'absolute',
        right: 16,
        bottom: 28,
        width: 72,
        height: 58,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#FFFFFF',
        borderRadius: 16,
        backgroundColor: '#E97124',
        elevation: 7,
        shadowColor: '#000000',
        shadowOpacity: 0.26,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },
    reportHazardIcon: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '900',
        lineHeight: 22,
    },
    reportHazardText: {
        marginTop: 1,
        color: '#FFFFFF',
        fontSize: 7,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    mapAttribution: {
        marginTop: 6,
        color: '#A0A79E',
        fontSize: 8,
    },
    destinationCard: {
        position: 'absolute',
        right: 10,
        bottom: 10,
        left: 10,
        zIndex: 20,
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 12,
        borderTopWidth: 1,
        borderTopColor: '#293029',
        borderWidth: 1,
        borderRadius: 22,
        backgroundColor: '#0D100D',
    },
    cardHeading: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    peakIcon: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
        borderRadius: 14,
        backgroundColor: '#1A2618',
    },
    peakIconText: {
        color: '#19F000',
        fontSize: 22,
        fontWeight: '800',
    },
    cardTitleWrap: {
        flex: 1,
    },
    cardEyebrow: {
        color: '#7D847C',
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 1.3,
    },
    cardTitle: {
        marginTop: 3,
        color: '#FFFFFF',
        fontSize: 17,
        fontWeight: '800',
    },
    mapReadyBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 5,
        borderWidth: 1,
        borderColor: '#2E3A2C',
        borderRadius: 11,
        backgroundColor: '#141A13',
    },
    readyDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: '#19F000',
    },
    mapReadyText: {
        color: '#C8D1C4',
        fontSize: 7,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    cardDescription: {
        marginTop: 9,
        color: '#B3BAB1',
        fontSize: 10,
    },
    routeNotice: {
        marginTop: 5,
        color: '#777F76',
        fontSize: 8,
        lineHeight: 12,
    },
    openMapButton: {
        height: 42,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        marginTop: 8,
        borderRadius: 14,
        backgroundColor: '#19F000',
    },
    openMapButtonText: {
        color: '#071006',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    openMapArrow: {
        color: '#071006',
        fontSize: 16,
        fontWeight: '800',
    },
    photoModalBackdrop: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        backgroundColor: 'rgba(0,0,0,0.94)',
    },
    photoModalClose: {
        position: 'absolute',
        top: 48,
        right: 20,
        zIndex: 1,
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 21,
        backgroundColor: '#252B25',
    },
    photoModalCloseText: {
        color: '#FFFFFF',
        fontSize: 28,
        lineHeight: 31,
    },
    photoModalImage: {
        width: '100%',
        height: '72%',
    },
    photoModalTitle: {
        marginTop: 16,
        color: '#FFFFFF',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
    },
    photoModalCoordinates: {
        marginTop: 6,
        color: '#B5BDB4',
        fontSize: 10,
    },
    webMapFallback: {
        flex: 1,
        justifyContent: 'center',
        padding: 18,
    },
    webMapImage: {
        opacity: 0.72,
    },
    webMapOverlay: {
        alignItems: 'center',
        padding: 22,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        borderRadius: 18,
        backgroundColor: 'rgba(8,10,8,0.78)',
    },
    webPin: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 21,
        backgroundColor: '#19F000',
    },
    webPinText: {
        color: '#071006',
        fontSize: 24,
    },
    webMapTitle: {
        marginTop: 12,
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '800',
    },
    webMapText: {
        marginTop: 6,
        color: '#D4D9D2',
        fontSize: 11,
        textAlign: 'center',
    },
    webMapButton: {
        marginTop: 15,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 10,
        backgroundColor: '#19F000',
    },
    webMapButtonText: {
        color: '#071006',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    summitNameButton: {
        marginTop: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: '#FFFFFF',
        borderRadius: 12,
        backgroundColor: 'rgba(8,10,8,0.88)',
    },
    summitModalBackdrop: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.62)',
    },
    summitSheet: {
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 24,
        borderTopWidth: 1,
        borderWidth: 1,
        borderBottomWidth: 0,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
    },
    summitHandle: {
        alignSelf: 'center',
        width: 38,
        height: 4,
        marginBottom: 12,
        borderRadius: 2,
        backgroundColor: '#8D948B',
    },
    summitSheetHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    summitCloseButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 19,
    },
    summitCloseText: {
        fontSize: 28,
        lineHeight: 32,
    },
    summitDetails: {
        flexDirection: 'row',
        marginTop: 16,
        padding: 12,
        borderWidth: 1,
        borderRadius: 14,
    },
    summitDetailItem: {
        flex: 1,
    },
    summitDetailDivider: {
        width: 1,
        marginHorizontal: 12,
    },
    summitDetailLabel: {
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 1,
    },
    summitDetailValue: {
        marginTop: 4,
        fontSize: 11,
        fontWeight: '700',
    },
    summitDescription: {
        marginTop: 14,
        fontSize: 11,
        lineHeight: 17,
    },
});