import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    AppState,
    Image,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import HikeMapPreview from '../components/HikeMapPreview';
import { MAPTILER_API_KEY } from '../constants/mapImagery';
import { useTheme } from '../contexts/ThemeContext';
import { radius, spacing } from '../constants/designTokens';

type HikePhase = 'ready' | 'tracking' | 'paused' | 'complete';
type HikeRoutePoint = { latitude: number; longitude: number };
type HikePhotoPin = HikeRoutePoint & {
    id: number;
    uri: string;
    thumbnail: string;
};
type MapTilerGeocodingResponse = {
    features?: Array<{ place_name?: string }>;
};

const getPlaceName = async (coords: HikeRoutePoint) => {
    if (Platform.OS === 'web') {
        if (!MAPTILER_API_KEY) {
            return `${coords.latitude.toFixed(4)}°, ${coords.longitude.toFixed(4)}°`;
        }

        const url =
            `https://api.maptiler.com/geocoding/${coords.longitude},${coords.latitude}.json` +
            `?key=${encodeURIComponent(MAPTILER_API_KEY)}&limit=1`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Place lookup failed with status ${response.status}`);
        }
        const result = (await response.json()) as MapTilerGeocodingResponse;
        return result.features?.[0]?.place_name ?? null;
    }

    const [address] = await Location.reverseGeocodeAsync(coords);
    if (!address) {
        return null;
    }

    const locality =
        address.district ||
        address.city ||
        address.subregion ||
        address.region ||
        address.country;
    const secondary =
        address.region && address.region !== locality
            ? address.region
            : address.country && address.country !== locality
                ? address.country
                : null;

    return [locality, secondary].filter((part): part is string => Boolean(part)).join(', ') || address.name || null;
};

const formatDuration = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [hours, minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
};

const formatDistance = (distanceMeters: number) =>
    distanceMeters >= 1000
        ? `${(distanceMeters / 1000).toFixed(2)} km`
        : `${Math.round(distanceMeters)} m`;

const distanceBetween = (
    start: HikeRoutePoint,
    end: HikeRoutePoint,
) => {
    const radians = (degrees: number) => (degrees * Math.PI) / 180;
    const latitudeDelta = radians(end.latitude - start.latitude);
    const longitudeDelta = radians(end.longitude - start.longitude);
    const startLatitude = radians(start.latitude);
    const endLatitude = radians(end.latitude);
    const haversine =
        Math.sin(latitudeDelta / 2) ** 2 +
        Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDelta / 2) ** 2;
    const boundedHaversine = Math.min(1, Math.max(0, haversine));

    return 2 * 6_371_000 * Math.atan2(
        Math.sqrt(boundedHaversine),
        Math.sqrt(1 - boundedHaversine),
    );
};

const HikeSessionPage = () => {
    const { colors } = useTheme();
    const [phase, setPhase] = useState<HikePhase>('ready');
    const [isStarting, setIsStarting] = useState(false);
    const [isTakingPhoto, setIsTakingPhoto] = useState(false);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [distanceMeters, setDistanceMeters] = useState(0);
    const [lastLocation, setLastLocation] = useState<Location.LocationObjectCoords | null>(null);
    const [lastGpsUpdateAt, setLastGpsUpdateAt] = useState<number | null>(null);
    const [routePoints, setRoutePoints] = useState<HikeRoutePoint[]>([]);
    const [photoPins, setPhotoPins] = useState<HikePhotoPin[]>([]);
    const [selectedPhoto, setSelectedPhoto] = useState<HikePhotoPin | null>(null);
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    const [fromPlace, setFromPlace] = useState('');
    const [toPlace, setToPlace] = useState('');
    const [placeName, setPlaceName] = useState('Location not set');
    const [placeHint, setPlaceHint] = useState('Use GPS to find the nearby place.');
    const [isLocating, setIsLocating] = useState(false);
    const [statusMessage, setStatusMessage] = useState(
        'Start tracking when you reach the trailhead.',
    );
    const locationSubscription = useRef<Location.LocationSubscription | null>(null);
    const previousLocation = useRef<Location.LocationObjectCoords | null>(null);
    const photoPinId = useRef(0);
    const isTracking = useRef(false);
    const placeLookupInFlight = useRef(false);
    const lastPlaceLookupLocation = useRef<HikeRoutePoint | null>(null);
    const lastPlaceLookupAt = useRef(0);

    const updatePlaceFromCoords = useCallback(async (coords: HikeRoutePoint, force = false) => {
        const lastLookup = lastPlaceLookupLocation.current;
        if (
            !force &&
            lastLookup &&
            (distanceBetween(lastLookup, coords) < 1000 || Date.now() - lastPlaceLookupAt.current < 60_000)
        ) {
            return;
        }

        if (placeLookupInFlight.current) {
            return;
        }

        placeLookupInFlight.current = true;
        lastPlaceLookupLocation.current = coords;
        lastPlaceLookupAt.current = Date.now();
        try {
            const resolvedPlace = await getPlaceName(coords);
            setPlaceName(resolvedPlace || 'Nearby place not found');
            setPlaceHint(
                Platform.OS === 'web'
                    ? MAPTILER_API_KEY
                        ? 'Based on your current GPS location.'
                        : 'Add a MapTiler key to show place names in the browser.'
                    : 'Based on your current GPS location.',
            );
        } catch {
            setPlaceName('Place name unavailable');
            setPlaceHint('GPS is available, but the nearby place could not be looked up.');
        } finally {
            placeLookupInFlight.current = false;
        }
    }, []);

    useEffect(() => {
        let isCurrent = true;

        const locateIfAlreadyAllowed = async () => {
            try {
                const permission = await Location.getForegroundPermissionsAsync();
                if (!isCurrent || permission.status !== 'granted') {
                    return;
                }

                setIsLocating(true);
                const current = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
                if (!isCurrent) {
                    return;
                }

                setLastLocation(current.coords);
                setLastGpsUpdateAt(Date.now());
                await updatePlaceFromCoords(current.coords, true);
            } catch {
                if (isCurrent) {
                    setPlaceName('Current place unavailable');
                    setPlaceHint('Tap Locate to try again.');
                }
            } finally {
                if (isCurrent) {
                    setIsLocating(false);
                }
            }
        };

        void locateIfAlreadyAllowed();
        return () => {
            isCurrent = false;
        };
    }, [updatePlaceFromCoords]);

    useEffect(() => {
        if (phase !== 'tracking') {
            return;
        }

        const timer = setInterval(() => {
            setElapsedSeconds((seconds) => seconds + 1);
        }, 1000);

        return () => clearInterval(timer);
    }, [phase]);

    useEffect(() => {
        const appStateSubscription = AppState.addEventListener('change', (nextState) => {
            if (nextState !== 'active' && isTracking.current) {
                isTracking.current = false;
                locationSubscription.current?.remove();
                locationSubscription.current = null;
                setPhase('paused');
                setStatusMessage('Tracking paused in the background. Resume when you return.');
            }
        });

        return () => {
            appStateSubscription.remove();
            isTracking.current = false;
            locationSubscription.current?.remove();
            locationSubscription.current = null;
        };
    }, []);

    const handleLocationUpdate = (location: Location.LocationObject) => {
        if (!isTracking.current) {
            return;
        }

        const coords = location.coords;
        setLastLocation(coords);
        setLastGpsUpdateAt(Date.now());

        if (coords.accuracy !== null && coords.accuracy > 50) {
            setStatusMessage('GPS signal is weak. Distance may update slowly.');
            return;
        }
        void updatePlaceFromCoords(coords);

        const previous = previousLocation.current;
        if (!previous) {
            previousLocation.current = coords;
            setRoutePoints((points) => [...points, {
                latitude: coords.latitude,
                longitude: coords.longitude,
            }]);
            setStatusMessage('GPS connected. Move a few meters to draw your route.');
            return;
        }

        const segmentMeters = distanceBetween(previous, coords);
        if (segmentMeters < 3) {
            setStatusMessage('GPS connected. Move a few meters to draw your route.');
            return;
        }

        previousLocation.current = coords;
        if (segmentMeters > 150) {
            setStatusMessage('GPS position jumped. Waiting for a stable location fix.');
            return;
        }

        setDistanceMeters((total) => total + segmentMeters);
        setRoutePoints((points) => [...points, {
            latitude: coords.latitude,
            longitude: coords.longitude,
        }]);
        setStatusMessage('Hike recording. Keep Landas open to continue tracking.');
    };

    const startLocationUpdates = async () => {
        isTracking.current = true;
        try {
            const subscription = await Location.watchPositionAsync(
                {
                    accuracy: Location.Accuracy.High,
                    distanceInterval: 5,
                    timeInterval: 5000,
                },
                handleLocationUpdate,
            );

            if (!isTracking.current) {
                subscription.remove();
                return;
            }

            locationSubscription.current = subscription;
        } catch (error) {
            isTracking.current = false;
            throw error;
        }
    };
    const stopLocationUpdates = () => {
        isTracking.current = false;
        locationSubscription.current?.remove();
        locationSubscription.current = null;
    };
    const locateMe = async () => {
        setIsLocating(true);
        setPlaceName('Finding your place…');
        setPlaceHint('Waiting for a GPS location.');

        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                setPlaceName('Location permission needed');
                setPlaceHint('Allow location access to show your nearby place.');
                return;
            }

            const current = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });
            setLastLocation(current.coords);
            setLastGpsUpdateAt(Date.now());
            await updatePlaceFromCoords(current.coords, true);
        } catch {
            setPlaceName('Current place unavailable');
            setPlaceHint('Check location services, then try again.');
        } finally {
            setIsLocating(false);
        }
    };

    const takeHikePhoto = async () => {
        const shouldResumeTracking = phase === 'tracking';
        let cameraWasOpened = false;
        setIsTakingPhoto(true);
        try {
            const currentPosition = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            });
            setLastLocation(currentPosition.coords);
            setLastGpsUpdateAt(Date.now());

            const permission = await ImagePicker.requestCameraPermissionsAsync();
            if (!permission.granted) {
                Alert.alert(
                    'Camera permission needed',
                    'Allow camera access to take a photo and pin it to your hike map.',
                );
                return;
            }

            cameraWasOpened = true;
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                quality: 0.8,
            });
            const asset = result.assets?.[0];
            if (result.canceled || !asset) {
                return;
            }

            const thumbnailContext = ImageManipulator.manipulate(asset.uri, {
                maxWidth: 72,
                maxHeight: 72,
            });
            let thumbnailDataUri: string;
            try {
                const thumbnailImage = await thumbnailContext.renderAsync();
                try {
                    const thumbnailResult = await thumbnailImage.saveAsync({
                        base64: true,
                        compress: 0.65,
                        format: SaveFormat.JPEG,
                    });
                    if (!thumbnailResult.base64) {
                        throw new Error('Could not create a map thumbnail for this photo.');
                    }
                    thumbnailDataUri = `data:image/jpeg;base64,${thumbnailResult.base64}`;
                } finally {
                    thumbnailImage.release();
                }
            } finally {
                thumbnailContext.release();
            }

            photoPinId.current += 1;
            setPhotoPins((pins) => [
                ...pins,
                {
                    id: photoPinId.current,
                    uri: asset.uri,
                    thumbnail: thumbnailDataUri,
                    latitude: currentPosition.coords.latitude,
                    longitude: currentPosition.coords.longitude,
                },
            ]);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Your current location or camera is unavailable.';
            Alert.alert('Unable to add photo', message);
        } finally {
            if (
                cameraWasOpened &&
                shouldResumeTracking &&
                AppState.currentState === 'active' &&
                !isTracking.current
            ) {
                previousLocation.current = null;
                try {
                    await startLocationUpdates();
                    if (isTracking.current) {
                        setPhase('tracking');
                        setStatusMessage('Hike recording. Keep Landas open to continue tracking.');
                    }
                } catch (error) {
                    stopLocationUpdates();
                    setPhase('paused');
                    setStatusMessage('Photo added. Tracking is paused; resume to continue.');
                    const message = error instanceof Error ? error.message : 'GPS tracking could not resume.';
                    Alert.alert('Photo added, hike paused', message);
                }
            }
            setIsTakingPhoto(false);
        }
    };

    const startHike = async () => {
        setIsStarting(true);
        setStatusMessage('Waiting for location permission...');

        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                setStatusMessage('Location access is required to record your hike.');
                Alert.alert(
                    'Location permission needed',
                    'Allow location access while using Landas to track your hike.',
                );
                return;
            }

            setElapsedSeconds(0);
            setDistanceMeters(0);
            setLastGpsUpdateAt(null);
            setRoutePoints([]);
            previousLocation.current = null;

            if (AppState.currentState !== 'active') {
                setStatusMessage('Return to Landas to start tracking your hike.');
                return;
            }

            setStatusMessage('Connecting to GPS. Move to record your route.');
            await startLocationUpdates();
            if (isTracking.current) {
                setPhase('tracking');
                setStatusMessage('GPS tracking is on. Move a few meters to draw your route.');
            }
        } catch (error) {
            stopLocationUpdates();
            setStatusMessage('Could not start GPS tracking.');
            const message = error instanceof Error ? error.message : 'Your current location is unavailable.';
            Alert.alert('Unable to start hike', message);
        } finally {
            setIsStarting(false);
        }
    };

    const resumeHike = async () => {
        if (AppState.currentState !== 'active') {
            setStatusMessage('Return to Landas to resume tracking.');
            return;
        }

        setIsStarting(true);
        setStatusMessage('Reconnecting to GPS...');
        setLastGpsUpdateAt(null);
        previousLocation.current = null;

        try {
            await startLocationUpdates();
            if (isTracking.current) {
                setPhase('tracking');
                setStatusMessage('Hike recording. Keep Landas open to continue tracking.');
            }
        } catch (error) {
            stopLocationUpdates();
            setStatusMessage('Could not resume GPS tracking.');
            const message = error instanceof Error ? error.message : 'Your current location is unavailable.';
            Alert.alert('Unable to resume hike', message);
        } finally {
            setIsStarting(false);
        }
    };

    const pauseHike = () => {
        stopLocationUpdates();
        setPhase('paused');
        setStatusMessage('Hike paused. Resume when you are ready.');
    };

    const finishHike = () => {
        stopLocationUpdates();
        setPhase('complete');
        setStatusMessage('Hike ended. Your time and distance summary is shown below.');
    };

    const resetHike = () => {
        stopLocationUpdates();
        previousLocation.current = null;
        setElapsedSeconds(0);
        setDistanceMeters(0);
        setLastGpsUpdateAt(null);
        setRoutePoints([]);
        setPhotoPins([]);
        photoPinId.current = 0;
        setFromPlace('');
        setToPlace('');
        setPhase('ready');
        setStatusMessage('Start tracking when you reach the trailhead.');
    };

    const openFullMap = () => {
        if (!lastLocation) {
            router.push('/mappage');
            return;
        }

        router.push({
            pathname: '/mappage',
            params: {
                latitude: String(lastLocation.latitude),
                longitude: String(lastLocation.longitude),
                place: placeName,
                photos: JSON.stringify(photoPins),
            },
        });
    };

    const reportHazard = () => {
        router.push({
            pathname: '/hazard_report',
            params: lastLocation
                ? {
                      latitude: String(lastLocation.latitude),
                      longitude: String(lastLocation.longitude),
                  }
                : {},
        });
    };

    const openPhotoPin = (photoId: number) => {
        setSelectedPhoto(photoPins.find((photo) => photo.id === photoId) ?? null);
    };

    const gpsAccuracy = lastLocation?.accuracy;
    const gpsIsStale =
        phase === 'tracking' && lastGpsUpdateAt !== null && Date.now() - lastGpsUpdateAt > 15_000;
    const gpsAccuracyLabel =
        gpsAccuracy == null
            ? phase === 'ready'
                ? 'Not started'
                : 'Searching'
            : `${Math.round(gpsAccuracy)} m`;
    const gpsSignalLabel =
        gpsIsStale
            ? 'SIGNAL LOST'
            : gpsAccuracy == null
                ? phase === 'ready' ? 'NOT STARTED' : 'SEARCHING'
                : gpsAccuracy <= 10
                ? 'STRONG SIGNAL'
                : gpsAccuracy <= 30
                    ? 'GOOD SIGNAL'
                    : 'WEAK SIGNAL';
    const gpsSignalColor =
        gpsIsStale
            ? '#B42318'
            : gpsAccuracy == null
                ? colors.muted
                : gpsAccuracy <= 10
                ? colors.accent
                : gpsAccuracy <= 30
                    ? '#D8B64C'
                    : '#E27C5B';
    const gpsSignalStrength =
        gpsIsStale || gpsAccuracy == null ? 0 : gpsAccuracy <= 10 ? 4 : gpsAccuracy <= 30 ? 3 : 1;
    const trackingMessage = gpsIsStale
        ? 'GPS updates stopped. Move to an open area, check location access, then pause and resume tracking.'
        : phase === 'tracking' && gpsAccuracy == null
            ? 'Waiting for the first GPS fix. Move to an open area with a clear view of the sky.'
            : statusMessage;

    return (
        <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <View style={[styles.page, { backgroundColor: colors.background }]}>
                <View style={[styles.header, { borderBottomColor: colors.border }]}>
                    <Pressable
                        accessibilityLabel="Go back"
                        accessibilityRole="button"
                        onPress={() => router.back()}
                        style={[styles.headerButton, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                    >
                        <Text style={[styles.backArrow, { color: colors.foreground }]}>‹</Text>
                    </Pressable>
                    <View style={styles.headerCopy}>
                        <Text style={[styles.headerTitle, { color: colors.foreground }]}>HIKE TRACKER</Text>
                        <Text style={[styles.headerSubtitle, { color: colors.muted }]}>YOUR CURRENT TRAIL</Text>
                    </View>
                    <Pressable
                        accessibilityLabel="Open trail map"
                        accessibilityRole="button"
                        onPress={openFullMap}
                        style={[styles.mapButton, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                    >
                        <Text style={[styles.mapButtonText, { color: colors.accent }]}>MAP</Text>
                    </Pressable>
                </View>

                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={[styles.trackingHero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.heroTopRow}>
                            <View style={[styles.statusPill, { backgroundColor: colors.accentSoft }]}>
                                <View
                                    style={[
                                        styles.statusDot,
                                        { backgroundColor: phase === 'tracking' ? colors.accent : colors.muted },
                                    ]}
                                />
                                <Text style={[styles.statusLabel, { color: colors.foreground }]}>
                                    {phase === 'tracking' ? 'RECORDING' : phase === 'paused' ? 'PAUSED' : phase === 'complete' ? 'HIKE COMPLETE' : 'READY'}
                                </Text>
                            </View>
                            <Text style={[styles.heroActivityType, { color: colors.muted }]}>HIKING</Text>
                        </View>
                        <Text accessibilityLiveRegion="polite" style={[styles.trackingHeroMessage, { color: colors.secondary }]}>{trackingMessage}</Text>
                        <View style={[styles.metricsCard, { backgroundColor: colors.elevatedSurface }]}>
                            <View style={styles.metric}>
                                <Text style={[styles.metricLabel, { color: colors.muted }]}>TIME</Text>
                                <Text style={[styles.heroMetricValue, { color: colors.foreground }]}>{formatDuration(elapsedSeconds)}</Text>
                            </View>
                            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
                            <View style={styles.metric}>
                                <Text style={[styles.metricLabel, { color: colors.muted }]}>DISTANCE</Text>
                                <Text style={[styles.heroMetricValue, { color: colors.foreground }]}>{formatDistance(distanceMeters)}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.mapPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.mapPanelHeading}>
                            <View>
                                <Text style={[styles.mapPanelEyebrow, { color: colors.muted }]}>ROUTE</Text>
                                <Text style={[styles.mapPanelTitle, { color: colors.foreground }]}>
                                    {placeName}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityLabel="Open full trail map"
                                accessibilityRole="button"
                                onPress={openFullMap}
                                style={[styles.mapPanelActionButton, { backgroundColor: colors.accentSoft }]}
                            >
                                <Text style={[styles.mapPanelAction, { color: colors.accent }]}>FULL MAP ↗</Text>
                            </Pressable>
                        </View>
                        <HikeMapPreview
                            location={lastLocation}
                            photoPins={photoPins}
                            routePoints={routePoints}
                            onOpenMap={() => setIsMapExpanded(true)}
                            onPhotoPress={openPhotoPin}
                        />
                        <Pressable
                            accessibilityLabel="Report a trail hazard"
                            accessibilityRole="button"
                            onPress={reportHazard}
                            style={[
                                styles.hazardReportAction,
                                { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                            ]}
                        >
                            <View style={styles.hazardReportIcon}>
                                <Text style={styles.hazardReportIconText}>!</Text>
                            </View>
                            <View style={styles.hazardReportCopy}>
                                <Text style={[styles.hazardReportTitle, { color: colors.foreground }]}>
                                    REPORT A HAZARD
                                </Text>
                                <Text style={[styles.hazardReportSubtitle, { color: colors.secondary }]}>
                                    {lastLocation
                                        ? 'Your current GPS location is ready to pin.'
                                        : 'Add a photo and pin where you spotted it.'}
                                </Text>
                            </View>
                            <Image
                                accessibilityIgnoresInvertColors
                                source={require('../../assets/images/icons8-arrow-50 (1).png')}
                                style={[styles.hazardReportArrow, { tintColor: colors.accent }]}
                            />
                        </Pressable>
                    </View>

                    <View style={[styles.placeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.placeCopy}>
                            <Text style={[styles.placeEyebrow, { color: colors.muted }]}>CURRENT PLACE</Text>
                            <Text style={[styles.placeName, { color: colors.foreground }]} numberOfLines={2}>
                                {placeName}
                            </Text>
                            <Text style={[styles.placeHint, { color: colors.secondary }]}>{placeHint}</Text>
                        </View>
                        <Pressable
                            accessibilityLabel="Find my current place using GPS"
                            accessibilityRole="button"
                            disabled={isLocating}
                            onPress={locateMe}
                            style={[
                                styles.locateButton,
                                { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                isLocating && styles.disabledButton,
                            ]}
                        >
                            <Text style={[styles.locateButtonText, { color: colors.accent }]}>
                                {isLocating ? 'LOCATING' : '⌖ LOCATE'}
                            </Text>
                        </Pressable>
                    </View>

                    <View style={[styles.routeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.routeCardHeading}>
                            <View>
                                <Text style={[styles.routeEyebrow, { color: colors.muted }]}>HIKE PLAN</Text>
                                <Text style={[styles.routeTitle, { color: colors.foreground }]}>Route details</Text>
                            </View>
                            <Text style={[styles.routeTag, { color: colors.accent }]}>
                                {phase === 'ready' ? 'OPTIONAL' : 'YOUR ROUTE'}
                            </Text>
                        </View>
                        {phase === 'ready' ? (
                            <View style={styles.routeFields}>
                                <View style={styles.routeField}>
                                    <Text style={[styles.routeFieldLabel, { color: colors.secondary }]}>FROM</Text>
                                    <TextInput
                                        accessibilityLabel="Hike starting point"
                                        autoCapitalize="words"
                                        onChangeText={setFromPlace}
                                        placeholder="Trailhead or starting point"
                                        placeholderTextColor={colors.muted}
                                        returnKeyType="done"
                                        selectionColor={colors.accent}
                                        style={[
                                            styles.routeInput,
                                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border, color: colors.foreground },
                                        ]}
                                        value={fromPlace}
                                    />
                                </View>
                                <View style={styles.routeField}>
                                    <Text style={[styles.routeFieldLabel, { color: colors.secondary }]}>TO</Text>
                                    <TextInput
                                        accessibilityLabel="Hike destination"
                                        autoCapitalize="words"
                                        onChangeText={setToPlace}
                                        placeholder="Destination or turnaround point"
                                        placeholderTextColor={colors.muted}
                                        returnKeyType="done"
                                        selectionColor={colors.accent}
                                        style={[
                                            styles.routeInput,
                                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border, color: colors.foreground },
                                        ]}
                                        value={toPlace}
                                    />
                                </View>
                            </View>
                        ) : (
                            <View style={styles.routeSummary}>
                                <View style={styles.routeSummaryRow}>
                                    <Text style={[styles.routeFieldLabel, { color: colors.secondary }]}>FROM</Text>
                                    <Text style={[styles.routeSummaryValue, { color: colors.foreground }]}>
                                        {fromPlace.trim() || 'Not set'}
                                    </Text>
                                </View>
                                <View style={styles.routeSummaryRow}>
                                    <Text style={[styles.routeFieldLabel, { color: colors.secondary }]}>TO</Text>
                                    <Text style={[styles.routeSummaryValue, { color: colors.foreground }]}>
                                        {toPlace.trim() || 'Not set'}
                                    </Text>
                                </View>
                            </View>
                        )}
                        <Text style={[styles.routeHint, { color: colors.muted }]}>
                            {phase === 'ready'
                                ? 'Optional plan only — GPS tracking records your actual path.'
                                : 'Planned route only — GPS tracking records your actual path.'}
                        </Text>
                    </View>

                    <View style={[styles.photoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.photoCardHeading}>
                            <View style={styles.photoCardCopy}>
                                <Text style={[styles.photoEyebrow, { color: colors.muted }]}>TRAIL MOMENTS</Text>
                                <Text style={[styles.photoTitle, { color: colors.foreground }]}>
                                    Map photos · {photoPins.length}
                                </Text>
                            </View>
                            {(phase === 'tracking' || phase === 'paused') && (
                                <Pressable
                                    accessibilityLabel="Take a photo and pin it to the hike map"
                                    accessibilityRole="button"
                                    disabled={isTakingPhoto}
                                    onPress={takeHikePhoto}
                                    style={[
                                        styles.photoButton,
                                        { backgroundColor: colors.accent },
                                        isTakingPhoto && styles.disabledButton,
                                    ]}
                                >
                                    <Text style={[styles.photoButtonText, { color: colors.accentText }]}>
                                        {isTakingPhoto ? 'OPENING CAMERA…' : '＋ TAKE PHOTO'}
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                        {photoPins.length > 0 ? (
                            <ScrollView
                                contentContainerStyle={styles.photoList}
                                horizontal
                                showsHorizontalScrollIndicator={false}
                            >
                                {photoPins.map((photo, index) => (
                                    <Pressable
                                        accessibilityLabel={`View hike photo ${index + 1}`}
                                        accessibilityRole="button"
                                        key={photo.id}
                                        onPress={() => setSelectedPhoto(photo)}
                                        style={styles.photoItem}
                                    >
                                        <Image
                                            accessibilityLabel={`Hike photo ${index + 1}`}
                                            resizeMode="cover"
                                            source={{ uri: photo.uri }}
                                            style={styles.photoThumbnail}
                                        />
                                        <Text style={[styles.photoCaption, { color: colors.secondary }]}>
                                            PIN {index + 1} · {photo.latitude.toFixed(4)}, {photo.longitude.toFixed(4)}
                                        </Text>
                                    </Pressable>
                                ))}
                            </ScrollView>
                        ) : (
                            <Text style={[styles.photoHint, { color: colors.secondary }]}>
                                {phase === 'tracking' || phase === 'paused'
                                    ? 'Take a photo to pin it at your current GPS location.'
                                    : 'Start your hike to add photos pinned to your GPS locations.'}
                            </Text>
                        )}
                        <Text style={[styles.photoNote, { color: colors.muted }]}>
                            Tracking may pause while the camera is open; tap Resume if needed. Photos are not saved after leaving this screen.
                        </Text>
                    </View>

                    <View style={[styles.gpsCard, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}>
                        <View style={styles.gpsCopy}>
                            <Text style={[styles.gpsTitle, { color: colors.foreground }]}>GPS ACCURACY</Text>
                            <Text style={[styles.gpsSubtitle, { color: colors.secondary }]}>
                                {gpsIsStale
                                    ? 'No recent updates. Move outdoors and resume tracking.'
                                    : gpsAccuracy == null
                                        ? phase === 'ready' ? 'Start a hike to request GPS access.' : 'Waiting for the first location fix.'
                                        : gpsAccuracy > 30 ? 'Weak GPS. Move to a more open area.' : 'Current location estimate'}
                            </Text>
                        </View>
                        <View style={styles.gpsValueWrap} accessibilityLabel={`${gpsSignalLabel}, accuracy ${gpsAccuracyLabel}`}>
                            <Text style={[styles.gpsSignalStatus, { color: gpsSignalColor }]}>{gpsSignalLabel}</Text>
                            <Text style={[styles.gpsValue, { color: colors.foreground }]}>{gpsAccuracyLabel}</Text>
                        </View>
                    </View>

                    <View style={[styles.noticeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.noticeBody, { color: colors.secondary }]}>
                            Landas does not provide live trail or weather reports. Confirm route details and current conditions with a local guide before leaving, and share your plan with someone. GPS recording may continue without map tiles, but nearby place names and map imagery need a data connection.
                        </Text>
                    </View>
                </ScrollView>

                <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
                    <View style={styles.actions}>
                        {phase === 'ready' && (
                            <Pressable
                                accessibilityLabel="Start hiking and record GPS distance"
                                accessibilityRole="button"
                                disabled={isStarting}
                                onPress={startHike}
                                style={[
                                    styles.primaryButton,
                                    { backgroundColor: colors.accent },
                                    isStarting && styles.disabledButton,
                                ]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>
                                    {isStarting ? 'CONNECTING TO GPS...' : 'START HIKE'}
                                </Text>
                            </Pressable>
                        )}
                        {phase === 'tracking' && (
                            <View style={styles.actionRow}>
                                <Pressable
                                    accessibilityLabel="Pause hike tracking"
                                    accessibilityRole="button"
                                    onPress={pauseHike}
                                    style={[styles.secondaryButton, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                                >
                                    <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>PAUSE</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel="Finish hike"
                                    accessibilityRole="button"
                                    onPress={finishHike}
                                    style={[styles.primaryButton, styles.flexButton, { backgroundColor: colors.accent }]}
                                >
                                    <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>FINISH HIKE</Text>
                                </Pressable>
                            </View>
                        )}
                        {phase === 'paused' && (
                            <View style={styles.actionRow}>
                                <Pressable
                                    accessibilityLabel="Resume hike tracking"
                                    accessibilityRole="button"
                                    disabled={isStarting}
                                    onPress={resumeHike}
                                    style={[styles.primaryButton, styles.flexButton, { backgroundColor: colors.accent }, isStarting && styles.disabledButton]}
                                >
                                    <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>
                                        {isStarting ? 'RECONNECTING...' : 'RESUME HIKE'}
                                    </Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel="Finish hike"
                                    accessibilityRole="button"
                                    onPress={finishHike}
                                    style={[styles.secondaryButton, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                                >
                                    <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>FINISH</Text>
                                </Pressable>
                            </View>
                        )}
                        {phase === 'complete' && (
                            <Pressable
                                accessibilityLabel="Start another hike"
                                accessibilityRole="button"
                                onPress={resetHike}
                                style={[styles.primaryButton, { backgroundColor: colors.accent }]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>START ANOTHER HIKE</Text>
                            </Pressable>
                        )}
                    </View>
                    <Text style={[styles.privacyNote, { color: colors.muted }]}>
                        Tracking pauses when Landas is minimized and is not saved after you leave.
                    </Text>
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
                                resizeMode="contain"
                                source={{ uri: selectedPhoto.uri }}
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
            <Modal
                animationType="slide"
                onRequestClose={() => setIsMapExpanded(false)}
                statusBarTranslucent
                visible={isMapExpanded}
            >
                <SafeAreaView style={[styles.expandedMapScreen, { backgroundColor: colors.background }]}>
                    <View style={styles.expandedMapCanvas}>
                        <HikeMapPreview
                            expanded
                            location={lastLocation}
                            photoPins={photoPins}
                            routePoints={routePoints}
                            onOpenMap={openFullMap}
                            onPhotoPress={openPhotoPin}
                        />
                        <View style={styles.expandedMapHeader}>
                            <Pressable
                                accessibilityLabel="Close expanded hike map"
                                accessibilityRole="button"
                                onPress={() => setIsMapExpanded(false)}
                                style={[styles.expandedMapClose, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                                <Text style={[styles.expandedMapCloseText, { color: colors.foreground }]}>×</Text>
                            </Pressable>
                            <View style={[styles.expandedMapTitleWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Text style={[styles.expandedMapEyebrow, { color: colors.muted }]}>HIKE MAP</Text>
                                <Text numberOfLines={1} style={[styles.expandedMapTitle, { color: colors.foreground }]}>
                                    {placeName}
                                </Text>
                            </View>
                            <Pressable
                                accessibilityLabel="Report a trail hazard"
                                accessibilityRole="button"
                                onPress={reportHazard}
                                style={styles.expandedHazardButton}
                            >
                                <Text style={styles.expandedHazardButtonText}>!</Text>
                            </Pressable>
                        </View>
                        <View style={[styles.expandedActivityPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.expandedSignalRow}>
                            <View style={styles.expandedSignalCopy}>
                                <View style={styles.signalBars}>
                                    {[8, 12, 16, 20].map((height, index) => (
                                        <View
                                            key={height}
                                            style={[
                                                styles.signalBar,
                                                { height, backgroundColor: index < gpsSignalStrength ? gpsSignalColor : colors.border },
                                            ]}
                                        />
                                    ))}
                                </View>
                                <Text style={[styles.expandedSignalLabel, { color: colors.foreground }]}>{gpsSignalLabel}</Text>
                            </View>
                            <Text style={[styles.expandedSignalAccuracy, { color: colors.secondary }]}>
                                GPS accuracy · {gpsAccuracyLabel}
                            </Text>
                        </View>
                        <View style={styles.expandedMetrics}>
                            <View style={styles.expandedMetric}>
                                <Text style={[styles.expandedMetricLabel, { color: colors.muted }]}>TIME</Text>
                                <Text style={[styles.expandedMetricValue, { color: colors.foreground }]}>{formatDuration(elapsedSeconds)}</Text>
                            </View>
                            <View style={[styles.expandedMetricDivider, { backgroundColor: colors.border }]} />
                            <View style={styles.expandedMetric}>
                                <Text style={[styles.expandedMetricLabel, { color: colors.muted }]}>DISTANCE</Text>
                                <Text style={[styles.expandedMetricValue, { color: colors.foreground }]}>{formatDistance(distanceMeters)}</Text>
                            </View>
                        </View>
                        {phase === 'ready' && (
                            <Pressable
                                accessibilityLabel="Start hike tracking from expanded map"
                                accessibilityRole="button"
                                disabled={isStarting}
                                onPress={startHike}
                                style={[styles.expandedPrimaryButton, { backgroundColor: colors.accent }, isStarting && styles.disabledButton]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>
                                    {isStarting ? 'CONNECTING TO GPS…' : 'START HIKE'}
                                </Text>
                            </Pressable>
                        )}
                        {phase === 'paused' && (
                            <Pressable
                                accessibilityLabel="Resume hike tracking from expanded map"
                                accessibilityRole="button"
                                disabled={isStarting}
                                onPress={resumeHike}
                                style={[styles.expandedPrimaryButton, { backgroundColor: colors.accent }, isStarting && styles.disabledButton]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>
                                    {isStarting ? 'RECONNECTING…' : 'RESUME HIKE'}
                                </Text>
                            </Pressable>
                        )}
                        {phase === 'tracking' && (
                            <Pressable
                                accessibilityLabel="Pause hike tracking from expanded map"
                                accessibilityRole="button"
                                onPress={pauseHike}
                                style={[styles.expandedPrimaryButton, { backgroundColor: colors.accent }]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>PAUSE HIKE</Text>
                            </Pressable>
                        )}
                        {phase === 'complete' && (
                            <Pressable
                                accessibilityLabel="Start another hike from expanded map"
                                accessibilityRole="button"
                                onPress={() => {
                                    resetHike();
                                    setIsMapExpanded(false);
                                }}
                                style={[styles.expandedPrimaryButton, { backgroundColor: colors.accent }]}
                            >
                                <Text style={[styles.primaryButtonText, { color: colors.accentText }]}>START ANOTHER HIKE</Text>
                            </Pressable>
                        )}
                        </View>
                    </View>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
};

export default HikeSessionPage;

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
        height: 66,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 17,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#252B25',
    },
    headerButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 15,
        backgroundColor: '#131713',
    },
    backArrow: {
        marginTop: -4,
        fontSize: 29,
        lineHeight: 34,
    },
    headerCopy: {
        flex: 1,
        marginLeft: 12,
    },
    headerTitle: {
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.5,
    },
    headerSubtitle: {
        marginTop: 2,
        fontSize: 8,
        fontWeight: '700',
        letterSpacing: 1,
    },
    mapButton: {
        minWidth: 58,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 14,
        backgroundColor: '#131713',
    },
    mapButtonText: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    content: {
        paddingHorizontal: spacing.screen,
        paddingTop: spacing.card,
        paddingBottom: spacing.card,
        gap: 12,
    },
    trackingHero: {
        padding: 16,
        borderWidth: 1,
        borderRadius: radius.card,
        gap: 12,
        elevation: 3,
        shadowColor: '#000000',
        shadowOpacity: 0.14,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    statusPill: {
        minHeight: 28,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 10,
        borderRadius: 14,
    },
    heroActivityType: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1.2,
    },
    trackingHeroMessage: {
        fontSize: 10,
        lineHeight: 15,
    },
    heroMetricValue: {
        fontSize: 29,
        fontWeight: '900',
        fontVariant: ['tabular-nums'],
    },
    placeCard: {
        minHeight: 90,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 15,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: radius.card,
        backgroundColor: '#101310',
    },
    placeCopy: {
        flex: 1,
        gap: 3,
    },
    placeEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    placeName: {
        fontSize: 18,
        fontWeight: '800',
    },
    placeHint: {
        fontSize: 9,
        lineHeight: 13,
    },
    routeCard: {
        padding: 16,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: radius.card,
        backgroundColor: '#101310',
        gap: 12,
    },
    routeCardHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    routeEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    routeTitle: {
        marginTop: 3,
        fontSize: 15,
        fontWeight: '800',
    },
    routeTag: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    routeFields: {
        gap: 10,
    },
    routeField: {
        gap: 5,
    },
    routeFieldLabel: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    routeInput: {
        minHeight: 46,
        paddingHorizontal: 13,
        borderWidth: 1,
        borderRadius: 13,
        fontSize: 12,
    },
    routeSummary: {
        gap: 9,
    },
    routeSummaryRow: {
        minHeight: 24,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    routeSummaryValue: {
        flex: 1,
        fontSize: 12,
        fontWeight: '700',
    },
    routeHint: {
        fontSize: 9,
        lineHeight: 13,
    },
    photoCard: {
        padding: 16,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: radius.card,
        backgroundColor: '#101310',
        gap: 10,
    },
    photoCardHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    photoCardCopy: {
        flex: 1,
        gap: 3,
    },
    photoEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    photoTitle: {
        fontSize: 14,
        fontWeight: '800',
    },
    photoButton: {
        minHeight: 36,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 11,
        borderRadius: 18,
    },
    photoButtonText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.4,
    },
    photoList: {
        gap: 10,
    },
    photoItem: {
        width: 120,
        gap: 5,
    },
    photoThumbnail: {
        width: 120,
        height: 104,
        borderRadius: 13,
        backgroundColor: '#202820',
    },
    photoCaption: {
        fontSize: 8,
        lineHeight: 12,
    },
    photoHint: {
        fontSize: 10,
        lineHeight: 15,
    },
    photoNote: {
        fontSize: 8,
        lineHeight: 12,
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
    locateButton: {
        minHeight: 36,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 18,
    },
    locateButtonText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    mapPanel: {
        padding: 14,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: radius.card,
        backgroundColor: '#101310',
    },
    mapPanelHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    mapPanelEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    mapPanelTitle: {
        marginTop: 3,
        fontSize: 14,
        fontWeight: '800',
    },
    mapPanelAction: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    mapPanelActionButton: {
        minHeight: 30,
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderRadius: 15,
    },
    hazardReportAction: {
        minHeight: 62,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        marginTop: 10,
        paddingHorizontal: 11,
        borderWidth: 1,
        borderRadius: 15,
    },
    hazardReportIcon: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        backgroundColor: '#E97124',
    },
    hazardReportIconText: {
        color: '#FFFFFF',
        fontSize: 20,
        fontWeight: '900',
    },
    hazardReportCopy: {
        flex: 1,
    },
    hazardReportTitle: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    hazardReportSubtitle: {
        marginTop: 3,
        fontSize: 9,
        lineHeight: 13,
    },
    hazardReportArrow: {
        width: 15,
        height: 15,
    },
    statusCard: {
        padding: 14,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 14,
        backgroundColor: '#101310',
    },
    statusHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    statusDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: '#777E76',
    },
    statusLabel: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1,
    },
    statusMessage: {
        marginTop: 7,
        fontSize: 11,
        lineHeight: 16,
    },
    metricsCard: {
        minHeight: 92,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderRadius: 16,
        backgroundColor: '#151A15',
    },
    metric: {
        flex: 1,
        alignItems: 'center',
        gap: 7,
    },
    metricLabel: {
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    metricValue: {
        fontSize: 22,
        fontWeight: '800',
        fontVariant: ['tabular-nums'],
    },
    metricDivider: {
        width: StyleSheet.hairlineWidth,
        height: 48,
        backgroundColor: '#293229',
    },
    gpsCard: {
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 16,
        backgroundColor: '#151A15',
    },
    gpsCopy: {
        gap: 4,
    },
    gpsTitle: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    gpsSubtitle: {
        fontSize: 11,
        lineHeight: 16,
    },
    gpsValueWrap: {
        alignItems: 'flex-end',
        gap: 4,
        marginLeft: 8,
    },
    gpsSignalStatus: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.25,
        textAlign: 'right',
    },
    gpsValue: {
        fontSize: 14,
        fontWeight: '800',
    },
    actions: {
        gap: 9,
    },
    footer: {
        paddingHorizontal: 16,
        paddingTop: 12,
        paddingBottom: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    expandedMapScreen: {
        flex: 1,
    },
    expandedMapCanvas: {
        flex: 1,
        position: 'relative',
    },
    expandedMapHeader: {
        position: 'absolute',
        top: 12,
        left: 14,
        right: 14,
        zIndex: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    expandedMapClose: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 20,
    },
    expandedMapCloseText: {
        marginTop: -2,
        fontSize: 28,
        lineHeight: 32,
    },
    expandedMapTitleWrap: {
        flex: 1,
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: 14,
    },
    expandedHazardButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#FFFFFF',
        borderRadius: 14,
        backgroundColor: '#E97124',
    },
    expandedHazardButtonText: {
        color: '#FFFFFF',
        fontSize: 21,
        fontWeight: '900',
    },
    expandedMapEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1.1,
    },
    expandedMapTitle: {
        marginTop: 3,
        fontSize: 14,
        fontWeight: '800',
    },
    expandedActivityPanel: {
        position: 'absolute',
        right: 12,
        bottom: 12,
        left: 12,
        zIndex: 2,
        paddingHorizontal: 18,
        paddingTop: 15,
        paddingBottom: 16,
        borderWidth: 1,
        borderRadius: 24,
        gap: 14,
        elevation: 10,
        shadowColor: '#000000',
        shadowOpacity: 0.3,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
    },
    expandedSignalRow: {
        minHeight: 32,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    expandedSignalCopy: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    signalBars: {
        height: 22,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 2,
    },
    signalBar: {
        width: 4,
        borderRadius: 2,
    },
    expandedSignalLabel: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    expandedSignalAccuracy: {
        fontSize: 9,
        fontWeight: '600',
    },
    expandedMetrics: {
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    expandedMetric: {
        flex: 1,
        alignItems: 'center',
        gap: 5,
    },
    expandedMetricLabel: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 1,
    },
    expandedMetricValue: {
        fontSize: 21,
        fontWeight: '900',
        fontVariant: ['tabular-nums'],
    },
    expandedMetricDivider: {
        width: StyleSheet.hairlineWidth,
        height: 36,
    },
    expandedPrimaryButton: {
        minHeight: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 15,
    },
    actionRow: {
        flexDirection: 'row',
        gap: 9,
    },
    primaryButton: {
        minHeight: 54,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderRadius: 16,
        backgroundColor: '#19F000',
    },
    flexButton: {
        flex: 1,
    },
    primaryButtonText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    secondaryButton: {
        minHeight: 54,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 16,
        backgroundColor: '#151A15',
    },
    secondaryButtonText: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    disabledButton: {
        opacity: 0.65,
    },
    noticeCard: {
        padding: 15,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 17,
        backgroundColor: '#101310',
    },
    noticeTitle: {
        fontSize: 11,
        fontWeight: '800',
    },
    noticeBody: {
        fontSize: 10,
        lineHeight: 15,
    },
    privacyNote: {
        marginTop: 7,
        fontSize: 9,
        lineHeight: 12,
        textAlign: 'center',
    },
});
