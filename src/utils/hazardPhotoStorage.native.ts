import { Directory, File, Paths } from 'expo-file-system';

export const persistHazardPhotos = async (
    photoUris: string[],
    reportId: string,
): Promise<string[]> => {
    const directory = new Directory(Paths.document, 'trail-hazard-photos');
    if (!directory.exists) {
        directory.create();
    }

    const storedUris: string[] = [];
    for (const [index, uri] of photoUris.entries()) {
        const source = new File(uri);
        const destination = new File(directory, `${reportId}-${index}.jpg`);
        await source.copy(destination);
        storedUris.push(destination.uri);
    }

    return storedUris;
};
