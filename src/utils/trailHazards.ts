import AsyncStorage from '@react-native-async-storage/async-storage';

export const HAZARD_CATEGORIES = [
    'Trail obstruction',
    'Landslide or rockfall',
    'Flooding',
    'Damaged trail or bridge',
    'Wildlife',
    'Other',
] as const;

export type HazardCategory = (typeof HAZARD_CATEGORIES)[number];
export type HazardReporterType = 'Hiker' | 'Tour operator';
export type HazardCoordinates = {
    latitude: number;
    longitude: number;
};

export type TrailHazardReport = HazardCoordinates & {
    id: string;
    category: HazardCategory;
    reporterType: HazardReporterType;
    description: string;
    photos: string[];
    photoThumbnails?: string[];
    createdAt: string;
};

const STORAGE_KEY = 'landas.trail-hazard-reports';
const MAX_REPORTS = 50;
const MAX_PHOTO_LENGTH = 750_000;

const isHazardCategory = (value: unknown): value is HazardCategory =>
    typeof value === 'string' &&
    HAZARD_CATEGORIES.some((category) => category === value);

const isTrailHazardReport = (value: unknown): value is TrailHazardReport => {
    if (!value || typeof value !== 'object') {
        return false;
    }

    const report = value as Record<string, unknown>;
    return (
        typeof report.id === 'string' &&
        isHazardCategory(report.category) &&
        (report.reporterType === 'Hiker' || report.reporterType === 'Tour operator') &&
        typeof report.description === 'string' &&
        Array.isArray(report.photos) &&
        report.photos.length > 0 &&
        report.photos.length <= 3 &&
        report.photos.every(
            (photo) =>
                typeof photo === 'string' &&
                (photo.startsWith('file://') ||
                    (photo.startsWith('data:image/jpeg;base64,') &&
                        photo.length <= MAX_PHOTO_LENGTH)),
        ) &&
        (report.photoThumbnails === undefined ||
            (Array.isArray(report.photoThumbnails) &&
                report.photoThumbnails.length === report.photos.length &&
                report.photoThumbnails.every(
                    (thumbnail) =>
                        typeof thumbnail === 'string' &&
                        thumbnail.startsWith('data:image/jpeg;base64,') &&
                        thumbnail.length <= 50_000,
                ))) &&
        typeof report.createdAt === 'string' &&
        Number.isFinite(report.latitude) &&
        typeof report.latitude === 'number' &&
        report.latitude >= -90 &&
        report.latitude <= 90 &&
        Number.isFinite(report.longitude) &&
        typeof report.longitude === 'number' &&
        report.longitude >= -180 &&
        report.longitude <= 180
    );
};

export const loadTrailHazardReports = async (): Promise<TrailHazardReport[]> => {
    const storedReports = await AsyncStorage.getItem(STORAGE_KEY);
    if (storedReports === null) {
        return [];
    }

    const parsed: unknown = JSON.parse(storedReports);
    if (!Array.isArray(parsed)) {
        throw new Error('Saved trail hazard reports have an invalid format.');
    }

    return parsed.filter(isTrailHazardReport).slice(0, MAX_REPORTS);
};

export const saveTrailHazardReport = async (
    report: TrailHazardReport,
): Promise<void> => {
    const reports = await loadTrailHazardReports();
    await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([report, ...reports].slice(0, MAX_REPORTS)),
    );
};
