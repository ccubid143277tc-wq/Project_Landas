import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Image,
    KeyboardAvoidingView,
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
import WebView, {
    type WebViewMessageEvent,
    type WebViewProps,
} from 'react-native-webview';
import { SATELLITE_SOURCE } from '../constants/mapImagery';
import { useTheme } from '../contexts/ThemeContext';
import {
    HAZARD_CATEGORIES,
    type HazardCategory,
    type HazardCoordinates,
    type HazardReporterType,
    saveTrailHazardReport,
} from '../utils/trailHazards';
import { persistHazardPhotos } from '../utils/hazardPhotoStorage';

const DEFAULT_MAP_CENTER: HazardCoordinates = {
    latitude: 7.5885859,
    longitude: 125.5493518,
};
const MAX_PHOTOS = 3;
const MAX_PHOTO_LENGTH = 750_000;

const mapHtmlTemplate = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css" />
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: #dce5d2; }
    .hazard-pin { box-sizing: border-box; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; border: 3px solid #fff; border-radius: 50% 50% 50% 8px; background: #e97124; color: #fff; font: 900 20px -apple-system, BlinkMacSystemFont, sans-serif; transform: rotate(-45deg); box-shadow: 0 2px 10px rgba(0,0,0,.5); }
    .hazard-pin span { transform: rotate(45deg); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script type="module">
    import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs';
    const map = new maplibregl.Map({
      container: 'map',
      center: __INITIAL_CENTER__,
      zoom: 13,
      minZoom: 4,
      maxZoom: 18,
      attributionControl: true,
      style: {
        version: 8,
        sources: { satellite: ${JSON.stringify(SATELLITE_SOURCE)} },
        layers: [{ id: 'satellite-layer', type: 'raster', source: 'satellite' }]
      }
    });
    let hazardMarker;
    const send = (message) => {
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
    };
    const placePin = (latitude, longitude) => {
      const element = document.createElement('div');
      element.className = 'hazard-pin';
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', 'Selected hazard location');
      element.innerHTML = '<span>!</span>';
      if (hazardMarker) hazardMarker.remove();
      hazardMarker = new maplibregl.Marker({ element, anchor: 'bottom' })
        .setLngLat([longitude, latitude])
        .addTo(map);
    };
    window.setSelectedHazard = (latitude, longitude) => {
      placePin(latitude, longitude);
      map.easeTo({ center: [longitude, latitude], zoom: 15, duration: 300 });
    };
    map.on('load', () => send({ type: 'ready' }));
    map.on('error', (event) => {
      if (event && event.error) send({ type: 'map-error' });
    });
    map.on('click', (event) => {
      const { lat, lng } = event.lngLat;
      placePin(lat, lng);
      send({ type: 'location-selected', latitude: lat, longitude: lng });
    });
  </script>
</body>
</html>`;

type HazardMapMessage = {
    type: 'ready' | 'map-error' | 'location-selected';
    latitude?: number;
    longitude?: number;
};

type AttachedPhoto = {
    uri: string;
    previewUri: string;
    thumbnail: string;
};

const parseCoordinateParams = (
    latitudeParam?: string,
    longitudeParam?: string,
): HazardCoordinates | null => {
    if (!latitudeParam || !longitudeParam) {
        return null;
    }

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
};

const HazardReportPage = () => {
    const { colors } = useTheme();
    const { latitude: latitudeParam, longitude: longitudeParam } =
        useLocalSearchParams<{ latitude?: string; longitude?: string }>();
    const startingLocation = useMemo(
        () => parseCoordinateParams(latitudeParam, longitudeParam),
        [latitudeParam, longitudeParam],
    );
    const [selectedLocation, setSelectedLocation] =
        useState<HazardCoordinates | null>(startingLocation);
    const [reporterType, setReporterType] =
        useState<HazardReporterType>('Hiker');
    const [category, setCategory] =
        useState<HazardCategory>(HAZARD_CATEGORIES[0]);
    const [description, setDescription] = useState('');
    const [photos, setPhotos] = useState<AttachedPhoto[]>([]);
    const [mapReady, setMapReady] = useState(false);
    const [expandedMapReady, setExpandedMapReady] = useState(false);
    const [isMapExpanded, setIsMapExpanded] = useState(false);
    const [mapError, setMapError] = useState(false);
    const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isSaved, setIsSaved] = useState(false);
    const [latitudeInput, setLatitudeInput] = useState(
        startingLocation ? startingLocation.latitude.toFixed(6) : '',
    );
    const [longitudeInput, setLongitudeInput] = useState(
        startingLocation ? startingLocation.longitude.toFixed(6) : '',
    );
    const mapRef = useRef<WebView<WebViewProps>>(null);
    const expandedMapRef = useRef<WebView<WebViewProps>>(null);
    const mapCenter = startingLocation ?? DEFAULT_MAP_CENTER;
    const mapHtml = useMemo(
        () =>
            mapHtmlTemplate.replace(
                '__INITIAL_CENTER__',
                JSON.stringify([mapCenter.longitude, mapCenter.latitude]),
            ),
        [mapCenter.latitude, mapCenter.longitude],
    );

    const handleMapMessage = (
        event: WebViewMessageEvent,
        mapTarget: 'form' | 'expanded',
    ) => {
        let message: HazardMapMessage;
        try {
            message = JSON.parse(event.nativeEvent.data) as HazardMapMessage;
        } catch {
            setMapError(true);
            return;
        }

        if (message.type === 'ready') {
            if (mapTarget === 'form') {
                setMapReady(true);
            } else {
                setExpandedMapReady(true);
            }
            setMapError(false);
        } else if (message.type === 'map-error') {
            setMapError(true);
        } else if (
            message.type === 'location-selected' &&
            typeof message.latitude === 'number' &&
            Number.isFinite(message.latitude) &&
            typeof message.longitude === 'number' &&
            Number.isFinite(message.longitude)
        ) {
            setSelectedLocation({
                latitude: message.latitude,
                longitude: message.longitude,
            });
        }
    };

    useEffect(() => {
        if (Platform.OS !== 'web' && mapReady && selectedLocation) {
            mapRef.current?.injectJavaScript(
                `window.setSelectedHazard(${selectedLocation.latitude}, ${selectedLocation.longitude}); true;`,
            );
        }
    }, [mapReady, selectedLocation]);

    useEffect(() => {
        if (Platform.OS !== 'web' && expandedMapReady && selectedLocation) {
            expandedMapRef.current?.injectJavaScript(
                `window.setSelectedHazard(${selectedLocation.latitude}, ${selectedLocation.longitude}); true;`,
            );
        }
    }, [expandedMapReady, selectedLocation]);

    const setMapPin = (location: HazardCoordinates) => {
        setSelectedLocation(location);
    };

    const locateHazard = async () => {
        try {
            const permission = await Location.requestForegroundPermissionsAsync();
            if (permission.status !== 'granted') {
                Alert.alert(
                    'Location permission needed',
                    'Allow location access to place the hazard pin at your current position.',
                );
                return;
            }

            const position = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
            });
            const location = {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
            };
            setMapPin(location);
            setLatitudeInput(location.latitude.toFixed(6));
            setLongitudeInput(location.longitude.toFixed(6));
        } catch (error) {
            Alert.alert(
                'Unable to get location',
                error instanceof Error ? error.message : 'Your current location is unavailable.',
            );
        }
    };

    const setPinFromCoordinates = () => {
        const latitude = Number(latitudeInput);
        const longitude = Number(longitudeInput);
        if (
            !latitudeInput.trim() ||
            !longitudeInput.trim() ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            Alert.alert(
                'Check the coordinates',
                'Enter a latitude from -90 to 90 and a longitude from -180 to 180.',
            );
            return;
        }

        setMapPin({ latitude, longitude });
    };

    const addPhoto = async (source: 'library' | 'camera') => {
        if (photos.length >= MAX_PHOTOS) {
            Alert.alert('Photo limit reached', `Attach up to ${MAX_PHOTOS} photos to a report.`);
            return;
        }

        setIsProcessingPhoto(true);
        try {
            if (source === 'camera') {
                const permission = await ImagePicker.requestCameraPermissionsAsync();
                if (!permission.granted) {
                    Alert.alert(
                        'Camera permission needed',
                        'Allow camera access to take a hazard photo.',
                    );
                    return;
                }
            }

            const result =
                source === 'camera'
                    ? await ImagePicker.launchCameraAsync({
                          mediaTypes: ['images'],
                          quality: 0.8,
                      })
                    : await ImagePicker.launchImageLibraryAsync({
                          mediaTypes: ['images'],
                          quality: 0.8,
                      });

            const asset = result.assets?.[0];
            if (result.canceled || !asset) {
                return;
            }

            const context = ImageManipulator.manipulate(asset.uri, {
                maxWidth: 640,
                maxHeight: 640,
            });
            let compressedPhoto: string;
            try {
                const image = await context.renderAsync();
                try {
                    const compressed = await image.saveAsync({
                        base64: Platform.OS === 'web',
                        compress: 0.55,
                        format: SaveFormat.JPEG,
                    });
                    if (Platform.OS === 'web' && !compressed.base64) {
                        throw new Error('The photo could not be prepared for this report.');
                    }
                    compressedPhoto =
                        Platform.OS === 'web'
                            ? `data:image/jpeg;base64,${compressed.base64}`
                            : compressed.uri;
                } finally {
                    image.release();
                }
            } finally {
                context.release();
            }

            const thumbnailContext = ImageManipulator.manipulate(compressedPhoto, {
                maxWidth: 72,
                maxHeight: 72,
            });
            let thumbnail: string;
            try {
                const thumbnailImage = await thumbnailContext.renderAsync();
                try {
                    const thumbnailResult = await thumbnailImage.saveAsync({
                        base64: true,
                        compress: 0.65,
                        format: SaveFormat.JPEG,
                    });
                    if (!thumbnailResult.base64) {
                        throw new Error('A map preview could not be created for this photo.');
                    }
                    thumbnail = `data:image/jpeg;base64,${thumbnailResult.base64}`;
                } finally {
                    thumbnailImage.release();
                }
            } finally {
                thumbnailContext.release();
            }

            if (thumbnail.length > 50_000) {
                throw new Error('A photo preview is too large to attach to this report.');
            }
            if (
                compressedPhoto.startsWith('data:image/jpeg;base64,') &&
                compressedPhoto.length > MAX_PHOTO_LENGTH
            ) {
                throw new Error('This photo is too large to save. Choose a smaller image.');
            }
            setPhotos((currentPhotos) => [
                ...currentPhotos,
                { uri: compressedPhoto, previewUri: compressedPhoto, thumbnail },
            ]);
        } catch (error) {
            Alert.alert(
                'Unable to add photo',
                error instanceof Error ? error.message : 'Please try selecting another photo.',
            );
        } finally {
            setIsProcessingPhoto(false);
        }
    };

    const submitReport = async () => {
        const trimmedDescription = description.trim();
        if (photos.length === 0) {
            Alert.alert('Add a photo', 'Attach at least one photo showing the trail hazard.');
            return;
        }
        if (!selectedLocation) {
            Alert.alert(
                'Choose a location',
                'Tap the map to pin the hazard, or use your current location.',
            );
            return;
        }
        if (!trimmedDescription) {
            Alert.alert('Add a description', 'Describe the hazard so others know what to expect.');
            return;
        }

        setIsSaving(true);
        try {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const storedPhotoUris = await persistHazardPhotos(
                photos.map((photo) => photo.uri),
                id,
            );
            await saveTrailHazardReport({
                id,
                category,
                reporterType,
                description: trimmedDescription,
                photos: storedPhotoUris,
                photoThumbnails: photos.map((photo) => photo.thumbnail),
                latitude: selectedLocation.latitude,
                longitude: selectedLocation.longitude,
                createdAt: new Date().toISOString(),
            });
            setIsSaved(true);
        } catch (error) {
            Alert.alert(
                'Report could not be saved',
                error instanceof Error ? error.message : 'Please try submitting the report again.',
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <SafeAreaView
            edges={['top', 'bottom']}
            style={[styles.safeArea, { backgroundColor: colors.background }]}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.page}
            >
                <View style={[styles.header, { borderBottomColor: colors.border }]}>
                    <Pressable
                        accessibilityLabel="Go back"
                        accessibilityRole="button"
                        onPress={() => router.back()}
                        style={[
                            styles.backButton,
                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                        ]}
                    >
                        <Text style={[styles.backArrow, { color: colors.foreground }]}>‹</Text>
                    </Pressable>
                    <View style={styles.headerCopy}>
                        <Text style={[styles.headerEyebrow, { color: colors.accent }]}>
                            TRAIL SAFETY
                        </Text>
                        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
                            Report a hazard
                        </Text>
                    </View>
                </View>

                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {isSaved ? (
                        <View
                            style={[
                                styles.successCard,
                                {
                                    backgroundColor: colors.elevatedSurface,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <View style={[styles.successIcon, { backgroundColor: colors.accentSoft }]}>
                                <Text style={[styles.successIconText, { color: colors.accent }]}>✓</Text>
                            </View>
                            <Text style={[styles.successTitle, { color: colors.foreground }]}>
                                Report saved
                            </Text>
                            <Text style={[styles.successBody, { color: colors.secondary }]}>
                                This report is saved on this device and its pin appears on the mobile trail map.
                                It is not shared with other devices yet.
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                onPress={() => router.back()}
                                style={[styles.submitButton, { backgroundColor: colors.accent }]}
                            >
                                <Text style={[styles.submitButtonText, { color: colors.accentText }]}>
                                    BACK TO MAP
                                </Text>
                            </Pressable>
                        </View>
                    ) : (
                        <>
                            <Text style={[styles.intro, { color: colors.secondary }]}>
                                Help hikers and local operators prepare by sharing a clear photo and exact location.
                            </Text>

                            <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                                I AM REPORTING AS
                            </Text>
                            <View style={styles.optionRow}>
                                {(['Hiker', 'Tour operator'] as const).map((option) => (
                                    <Pressable
                                        key={option}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: reporterType === option }}
                                        onPress={() => setReporterType(option)}
                                        style={[
                                            styles.optionChip,
                                            {
                                                backgroundColor:
                                                    reporterType === option
                                                        ? colors.accentSoft
                                                        : colors.surface,
                                                borderColor:
                                                    reporterType === option
                                                        ? colors.accent
                                                        : colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.optionText,
                                                {
                                                    color:
                                                        reporterType === option
                                                            ? colors.accent
                                                            : colors.secondary,
                                                },
                                            ]}
                                        >
                                            {option}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>

                            <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                                HAZARD TYPE
                            </Text>
                            <View style={styles.categoryGrid}>
                                {HAZARD_CATEGORIES.map((item) => (
                                    <Pressable
                                        key={item}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: category === item }}
                                        onPress={() => setCategory(item)}
                                        style={[
                                            styles.categoryChip,
                                            {
                                                backgroundColor:
                                                    category === item
                                                        ? colors.accentSoft
                                                        : colors.surface,
                                                borderColor:
                                                    category === item ? colors.accent : colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.categoryText,
                                                {
                                                    color:
                                                        category === item
                                                            ? colors.accent
                                                            : colors.secondary,
                                                },
                                            ]}
                                        >
                                            {item}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>

                            <Text style={[styles.sectionLabel, { color: colors.foreground }]}>
                                WHAT DID YOU SEE?
                            </Text>
                            <TextInput
                                accessibilityLabel="Hazard description"
                                maxLength={500}
                                multiline
                                onChangeText={setDescription}
                                placeholder="Describe the hazard, its size, and whether the trail is passable."
                                placeholderTextColor={colors.muted}
                                style={[
                                    styles.descriptionInput,
                                    {
                                        backgroundColor: colors.input,
                                        borderColor: colors.border,
                                        color: colors.foreground,
                                    },
                                ]}
                                textAlignVertical="top"
                                value={description}
                            />

                            <View style={styles.sectionHeading}>
                                <Text style={[styles.sectionLabel, styles.sectionLabelInline, { color: colors.foreground }]}>
                                    PHOTOS
                                </Text>
                                <Text style={[styles.sectionNote, { color: colors.muted }]}>
                                    UP TO {MAX_PHOTOS}
                                </Text>
                            </View>
                            <View style={styles.photoActions}>
                                <Pressable
                                    accessibilityRole="button"
                                    disabled={isProcessingPhoto || photos.length >= MAX_PHOTOS}
                                    onPress={() => void addPhoto('library')}
                                    style={[
                                        styles.photoAction,
                                        {
                                            backgroundColor: colors.surface,
                                            borderColor: colors.border,
                                            opacity: isProcessingPhoto || photos.length >= MAX_PHOTOS ? 0.5 : 1,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.photoActionIcon, { color: colors.accent }]}>＋</Text>
                                    <Text style={[styles.photoActionText, { color: colors.foreground }]}>
                                        Choose photo
                                    </Text>
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    disabled={isProcessingPhoto || photos.length >= MAX_PHOTOS}
                                    onPress={() => void addPhoto('camera')}
                                    style={[
                                        styles.photoAction,
                                        {
                                            backgroundColor: colors.surface,
                                            borderColor: colors.border,
                                            opacity: isProcessingPhoto || photos.length >= MAX_PHOTOS ? 0.5 : 1,
                                        },
                                    ]}
                                >
                                    <Text style={[styles.photoActionIcon, { color: colors.accent }]}>◎</Text>
                                    <Text style={[styles.photoActionText, { color: colors.foreground }]}>
                                        Take photo
                                    </Text>
                                </Pressable>
                            </View>
                            {isProcessingPhoto && (
                                <Text style={[styles.processingNote, { color: colors.secondary }]}>
                                    Preparing photo…
                                </Text>
                            )}
                            {photos.length > 0 && (
                                <View style={styles.photoStrip}>
                                    {photos.map((photo, index) => (
                                        <View key={`${index}-${photo.uri}`} style={styles.photoThumbWrap}>
                                            <Image
                                                accessibilityLabel={`Hazard photo ${index + 1}`}
                                                source={{ uri: photo.previewUri }}
                                                style={styles.photoThumb}
                                            />
                                            <Pressable
                                                accessibilityLabel={`Remove photo ${index + 1}`}
                                                accessibilityRole="button"
                                                onPress={() =>
                                                    setPhotos((items) =>
                                                        items.filter((_, photoIndex) => photoIndex !== index),
                                                    )
                                                }
                                                style={styles.removePhotoButton}
                                            >
                                                <Text style={styles.removePhotoText}>×</Text>
                                            </Pressable>
                                        </View>
                                    ))}
                                </View>
                            )}

                            <View style={styles.sectionHeading}>
                                <Text style={[styles.sectionLabel, styles.sectionLabelInline, { color: colors.foreground }]}>
                                    PIN THE LOCATION
                                </Text>
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() => void locateHazard()}
                                    style={styles.useLocationButton}
                                >
                                    <Text style={[styles.useLocationText, { color: colors.accent }]}>
                                        USE MY LOCATION
                                    </Text>
                                </Pressable>
                            </View>
                            <Text style={[styles.mapInstructions, { color: colors.secondary }]}>
                                {Platform.OS === 'web'
                                    ? 'Enter the coordinates where the hazard is located.'
                                    : 'Tap the map to drop the pin at the hazard.'}
                            </Text>
                            {Platform.OS === 'web' ? (
                                <View
                                    style={[
                                        styles.webLocationCard,
                                        {
                                            backgroundColor: colors.elevatedSurface,
                                            borderColor: colors.border,
                                        },
                                    ]}
                                >
                                    <View style={styles.coordinateInputs}>
                                        <TextInput
                                            accessibilityLabel="Hazard latitude"
                                            keyboardType="decimal-pad"
                                            onChangeText={setLatitudeInput}
                                            placeholder="Latitude"
                                            placeholderTextColor={colors.muted}
                                            style={[
                                                styles.coordinateInput,
                                                {
                                                    backgroundColor: colors.input,
                                                    borderColor: colors.border,
                                                    color: colors.foreground,
                                                },
                                            ]}
                                            value={latitudeInput}
                                        />
                                        <TextInput
                                            accessibilityLabel="Hazard longitude"
                                            keyboardType="decimal-pad"
                                            onChangeText={setLongitudeInput}
                                            placeholder="Longitude"
                                            placeholderTextColor={colors.muted}
                                            style={[
                                                styles.coordinateInput,
                                                {
                                                    backgroundColor: colors.input,
                                                    borderColor: colors.border,
                                                    color: colors.foreground,
                                                },
                                            ]}
                                            value={longitudeInput}
                                        />
                                    </View>
                                    <Pressable
                                        accessibilityRole="button"
                                        onPress={setPinFromCoordinates}
                                        style={[styles.setPinButton, { backgroundColor: colors.accent }]}
                                    >
                                        <Text style={[styles.setPinButtonText, { color: colors.accentText }]}>
                                            SET PIN
                                        </Text>
                                    </Pressable>
                                </View>
                            ) : (
                                <View
                                    style={[
                                        styles.mapFrame,
                                        { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                    ]}
                                >
                                    <WebView<WebViewProps>
                                        ref={mapRef}
                                        accessibilityLabel="Interactive satellite map. Tap to pin the hazard location."
                                        allowFileAccess={false}
                                        domStorageEnabled
                                        javaScriptEnabled
                                        onError={() => setMapError(true)}
                                        onMessage={(event) => handleMapMessage(event, 'form')}
                                        originWhitelist={['*']}
                                        source={{ html: mapHtml, baseUrl: 'https://landas.app' }}
                                        style={styles.map}
                                    />
                                    <Pressable
                                        accessibilityLabel="Expand hazard location map"
                                        accessibilityRole="button"
                                        onPress={() => setIsMapExpanded(true)}
                                        style={[
                                            styles.expandMapButton,
                                            { backgroundColor: colors.surface, borderColor: colors.border },
                                        ]}
                                    >
                                        <Text style={[styles.expandMapButtonText, { color: colors.foreground }]}>
                                            EXPAND MAP
                                        </Text>
                                    </Pressable>
                                    {mapError && (
                                        <View
                                            pointerEvents="none"
                                            style={[
                                                styles.mapError,
                                                { backgroundColor: colors.surface },
                                            ]}
                                        >
                                            <Text style={[styles.mapErrorText, { color: colors.secondary }]}>
                                                Map tiles could not load. Try again when you have a connection.
                                            </Text>
                                        </View>
                                    )}
                                </View>
                            )}
                            <View
                                style={[
                                    styles.locationSummary,
                                    { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                ]}
                            >
                                <View style={[styles.locationDot, { backgroundColor: selectedLocation ? colors.accent : colors.muted }]} />
                                <Text style={[styles.locationSummaryText, { color: colors.secondary }]}>
                                    {selectedLocation
                                        ? `${selectedLocation.latitude.toFixed(5)}, ${selectedLocation.longitude.toFixed(5)}`
                                        : 'No pin selected yet'}
                                </Text>
                            </View>

                            <Text style={[styles.localStorageNote, { color: colors.muted }]}>
                                Reports are currently saved only on this device; a shared reporting service is not connected.
                            </Text>
                            <Pressable
                                accessibilityRole="button"
                                disabled={isSaving || isProcessingPhoto}
                                onPress={() => void submitReport()}
                                style={[
                                    styles.submitButton,
                                    {
                                        backgroundColor: colors.accent,
                                        opacity: isSaving || isProcessingPhoto ? 0.6 : 1,
                                    },
                                ]}
                            >
                                <Text style={[styles.submitButtonText, { color: colors.accentText }]}>
                                    {isSaving ? 'SAVING REPORT…' : 'SUBMIT HAZARD REPORT'}
                                </Text>
                                <Image
                                    accessibilityIgnoresInvertColors
                                    source={require('../../assets/images/icons8-arrow-50 (1).png')}
                                    style={[styles.submitArrow, { tintColor: colors.accentText }]}
                                />
                            </Pressable>
                        </>
                    )}
                </ScrollView>
            </KeyboardAvoidingView>
            <Modal
                animationType="slide"
                onRequestClose={() => setIsMapExpanded(false)}
                statusBarTranslucent
                visible={isMapExpanded}
            >
                <SafeAreaView
                    edges={['top', 'bottom']}
                    style={[styles.expandedMapScreen, { backgroundColor: colors.background }]}
                >
                    <WebView<WebViewProps>
                        ref={expandedMapRef}
                        accessibilityLabel="Expanded interactive satellite map. Tap to move the hazard pin."
                        allowFileAccess={false}
                        domStorageEnabled
                        javaScriptEnabled
                        onError={() => setMapError(true)}
                        onMessage={(event) => handleMapMessage(event, 'expanded')}
                        originWhitelist={['*']}
                        source={{ html: mapHtml, baseUrl: 'https://landas.app' }}
                        style={styles.expandedMap}
                    />
                    <View style={styles.expandedMapHeader}>
                        <Pressable
                            accessibilityLabel="Close expanded hazard map"
                            accessibilityRole="button"
                            onPress={() => setIsMapExpanded(false)}
                            style={[
                                styles.expandedMapClose,
                                { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}
                        >
                            <Text style={[styles.expandedMapCloseText, { color: colors.foreground }]}>
                                ×
                            </Text>
                        </Pressable>
                        <View
                            style={[
                                styles.expandedMapTitle,
                                { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}
                        >
                            <Text style={[styles.expandedMapEyebrow, { color: colors.muted }]}>
                                HAZARD LOCATION
                            </Text>
                            <Text style={[styles.expandedMapCoordinates, { color: colors.foreground }]}>
                                {selectedLocation
                                    ? `${selectedLocation.latitude.toFixed(5)}, ${selectedLocation.longitude.toFixed(5)}`
                                    : 'Tap the map to place a pin'}
                            </Text>
                        </View>
                    </View>
                    <View style={[styles.expandedMapHint, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.expandedMapHintCopy}>
                            <Text style={[styles.expandedMapHintTitle, { color: colors.foreground }]}>
                                MOVE THE PIN
                            </Text>
                            <Text style={[styles.expandedMapHintBody, { color: colors.secondary }]}>
                                Tap the map to mark the hazard location.
                            </Text>
                        </View>
                        <Pressable
                            accessibilityLabel="Use my current location for the hazard pin"
                            accessibilityRole="button"
                            onPress={() => void locateHazard()}
                            style={[styles.expandedMapLocate, { backgroundColor: colors.accent }]}
                        >
                            <Text style={[styles.expandedMapLocateText, { color: colors.accentText }]}>
                                USE GPS
                            </Text>
                        </Pressable>
                    </View>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
};

export default HazardReportPage;

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
    },
    page: {
        flex: 1,
    },
    header: {
        minHeight: 68,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        borderBottomWidth: 1,
    },
    backButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 14,
    },
    backArrow: {
        marginTop: -4,
        fontSize: 29,
        lineHeight: 34,
    },
    headerCopy: {
        flex: 1,
    },
    headerEyebrow: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1.4,
    },
    headerTitle: {
        marginTop: 2,
        fontSize: 18,
        fontWeight: '800',
    },
    content: {
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
        padding: 18,
        paddingBottom: 36,
    },
    intro: {
        marginBottom: 20,
        fontSize: 12,
        lineHeight: 18,
    },
    sectionLabel: {
        marginBottom: 9,
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1,
    },
    optionRow: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 20,
    },
    optionChip: {
        minHeight: 40,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderWidth: 1,
        borderRadius: 13,
    },
    optionText: {
        fontSize: 11,
        fontWeight: '700',
    },
    categoryGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 20,
    },
    categoryChip: {
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderRadius: 12,
    },
    categoryText: {
        fontSize: 10,
        fontWeight: '700',
    },
    descriptionInput: {
        minHeight: 102,
        marginBottom: 20,
        paddingHorizontal: 13,
        paddingVertical: 11,
        borderWidth: 1,
        borderRadius: 14,
        fontSize: 12,
        lineHeight: 18,
    },
    sectionHeading: {
        minHeight: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 9,
    },
    sectionLabelInline: {
        marginBottom: 0,
    },
    sectionNote: {
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 0.7,
    },
    photoActions: {
        flexDirection: 'row',
        gap: 9,
    },
    photoAction: {
        minHeight: 46,
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderWidth: 1,
        borderRadius: 13,
    },
    photoActionIcon: {
        fontSize: 18,
        fontWeight: '700',
    },
    photoActionText: {
        fontSize: 10,
        fontWeight: '800',
    },
    processingNote: {
        marginTop: 8,
        fontSize: 10,
    },
    photoStrip: {
        flexDirection: 'row',
        gap: 9,
        marginTop: 10,
        marginBottom: 20,
    },
    photoThumbWrap: {
        position: 'relative',
    },
    photoThumb: {
        width: 72,
        height: 72,
        borderRadius: 12,
        backgroundColor: '#222922',
    },
    removePhotoButton: {
        position: 'absolute',
        top: -6,
        right: -6,
        width: 23,
        height: 23,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#080A08',
        borderRadius: 12,
        backgroundColor: '#252B25',
    },
    removePhotoText: {
        marginTop: -2,
        color: '#FFFFFF',
        fontSize: 18,
        lineHeight: 21,
    },
    useLocationButton: {
        paddingVertical: 5,
    },
    useLocationText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    mapInstructions: {
        marginTop: -3,
        marginBottom: 10,
        fontSize: 10,
        lineHeight: 15,
    },
    mapFrame: {
        height: 250,
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: 15,
    },
    map: {
        flex: 1,
        backgroundColor: '#DCE5D2',
    },
    expandMapButton: {
        position: 'absolute',
        top: 10,
        right: 10,
        zIndex: 2,
        minHeight: 34,
        justifyContent: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderRadius: 12,
    },
    expandMapButtonText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    mapError: {
        position: 'absolute',
        right: 12,
        bottom: 12,
        left: 12,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 9,
    },
    mapErrorText: {
        fontSize: 10,
        textAlign: 'center',
    },
    expandedMapScreen: {
        flex: 1,
    },
    expandedMap: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: '#DCE5D2',
    },
    expandedMapHeader: {
        position: 'absolute',
        top: 10,
        left: 12,
        right: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    expandedMapClose: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: 14,
    },
    expandedMapCloseText: {
        marginTop: -2,
        fontSize: 27,
        lineHeight: 30,
    },
    expandedMapTitle: {
        minHeight: 42,
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderWidth: 1,
        borderRadius: 13,
    },
    expandedMapEyebrow: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.9,
    },
    expandedMapCoordinates: {
        marginTop: 2,
        fontSize: 10,
        fontWeight: '700',
    },
    expandedMapHint: {
        position: 'absolute',
        right: 12,
        bottom: 10,
        left: 12,
        minHeight: 70,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderWidth: 1,
        borderRadius: 16,
    },
    expandedMapHintCopy: {
        flex: 1,
    },
    expandedMapHintTitle: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    expandedMapHintBody: {
        marginTop: 4,
        fontSize: 10,
        lineHeight: 14,
    },
    expandedMapLocate: {
        minHeight: 38,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderRadius: 12,
    },
    expandedMapLocateText: {
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    webLocationCard: {
        padding: 12,
        borderWidth: 1,
        borderRadius: 15,
    },
    coordinateInputs: {
        flexDirection: 'row',
        gap: 8,
    },
    coordinateInput: {
        minWidth: 0,
        height: 42,
        flex: 1,
        paddingHorizontal: 10,
        borderWidth: 1,
        borderRadius: 11,
        fontSize: 11,
    },
    setPinButton: {
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 9,
        borderRadius: 11,
    },
    setPinButtonText: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    locationSummary: {
        minHeight: 38,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 8,
        paddingHorizontal: 11,
        borderWidth: 1,
        borderRadius: 11,
    },
    locationDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    locationSummaryText: {
        fontSize: 10,
        fontWeight: '700',
    },
    localStorageNote: {
        marginTop: 18,
        marginBottom: 10,
        fontSize: 9,
        lineHeight: 14,
        textAlign: 'center',
    },
    submitButton: {
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        borderRadius: 15,
    },
    submitButtonText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    submitArrow: {
        width: 14,
        height: 14,
    },
    successCard: {
        alignItems: 'center',
        marginTop: 25,
        padding: 22,
        borderWidth: 1,
        borderRadius: 20,
    },
    successIcon: {
        width: 54,
        height: 54,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 27,
    },
    successIconText: {
        fontSize: 26,
        fontWeight: '900',
    },
    successTitle: {
        marginTop: 14,
        fontSize: 20,
        fontWeight: '800',
    },
    successBody: {
        marginTop: 8,
        marginBottom: 16,
        fontSize: 12,
        lineHeight: 19,
        textAlign: 'center',
    },
});
