import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import {
    Alert,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { radius, spacing, typeScale } from '../constants/designTokens';

type HomeTab = 'Home' | 'Trail Guide' | 'Saved';

const HOME_NAV_ICONS = {
    Home: require('../../assets/images/tabIcons/icons8-home-24.png'),
    Map: require('../../assets/images/tabIcons/icons8-location-50.png'),
    Notification: require('../../assets/images/tabIcons/icons8-notification-24.png'),
    Hike: require('../../assets/images/tabIcons/icons8-trail-50.png'),
    'Trail Guide': require('../../assets/images/tabIcons/icons8-paper-map-50.png'),
    Saved: require('../../assets/images/tabIcons/icons8-heart-50.png'),
} as const;

const Homepage = () => {
    const [activeTab, setActiveTab] = useState<HomeTab>('Home');
    const [isSaved, setIsSaved] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const { colors } = useTheme();

    const showHome = activeTab === 'Home';
    const showGuide = activeTab === 'Trail Guide';

    return (
        <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <View style={[styles.page, { backgroundColor: colors.background }]}>
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {showHome ? (
                        <View style={styles.homeHeader}>
                            <View style={styles.homeHeaderTop}>
                                <View style={styles.homeBrand}>
                                    <Image
                                        accessibilityLabel="LANDAS logo"
                                        source={require('../../assets/images/LANDAS LOGO.png')}
                                        style={styles.homeLogo}
                                    />
                                    <Text style={styles.wordmark}>
                                        <Text style={[styles.wordmarkLight, { color: colors.foreground }]}>LAN</Text>
                                        <Text style={[styles.wordmarkGreen, { color: colors.accent }]}>DAS</Text>
                                    </Text>
                                </View>
                                <View style={styles.headerActions}>
                                    <Pressable
                                        accessibilityLabel="Notifications"
                                        accessibilityRole="button"
                                        onPress={() =>
                                            Alert.alert(
                                                'Notifications',
                                                'Hike notifications are not available yet.',
                                            )
                                        }
                                        style={[
                                            styles.settingsBadge,
                                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                        ]}
                                    >
                                        <Image
                                            source={HOME_NAV_ICONS.Notification}
                                            style={[styles.homeHeaderIcon, { tintColor: colors.foreground }]}
                                        />
                                    </Pressable>
                                    <Pressable
                                        accessibilityLabel="Open settings"
                                        accessibilityRole="button"
                                        onPress={() => router.push('/settings_page')}
                                        style={[
                                            styles.settingsBadge,
                                            { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                        ]}
                                    >
                                        <Text style={[styles.settingsIcon, { color: colors.foreground }]}>⚙</Text>
                                    </Pressable>
                                </View>
                            </View>
                            <View
                                style={[
                                    styles.searchBar,
                                    { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                ]}
                            >
                                <Text style={[styles.searchIcon, { color: colors.accent }]}>⌕</Text>
                                <TextInput
                                    accessibilityLabel="Search LANDAS"
                                    placeholder="Search trails, places, and guides"
                                    placeholderTextColor={colors.muted}
                                    returnKeyType="search"
                                    style={[styles.searchInput, { color: colors.foreground }]}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                />
                            </View>
                        </View>
                    ) : (
                        <View style={styles.header}>
                            <Pressable
                                accessibilityLabel="Return to the Home section"
                                accessibilityRole="button"
                                onPress={() => setActiveTab('Home')}
                                style={styles.headerBrand}
                            >
                                <Image
                                    accessibilityLabel="LANDAS logo"
                                    source={require('../../assets/images/LANDAS LOGO.png')}
                                    style={styles.headerLogo}
                                />
                                <Text style={styles.wordmark}>
                                    <Text style={[styles.wordmarkLight, { color: colors.foreground }]}>LAN</Text>
                                    <Text style={[styles.wordmarkGreen, { color: colors.accent }]}>DAS</Text>
                                </Text>
                            </Pressable>
                            <View style={styles.headerActions}>
                                <Pressable
                                    accessibilityLabel="Open settings"
                                    accessibilityRole="button"
                                    onPress={() => router.push('/settings_page')}
                                    style={[styles.settingsBadge, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                                >
                                    <Text style={[styles.settingsIcon, { color: colors.foreground }]}>⚙</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel="Open your profile"
                                    accessibilityRole="button"
                                    onPress={() => router.push('/profilepage')}
                                    style={[styles.profileBadge, { backgroundColor: colors.elevatedSurface, borderColor: colors.border }]}
                                >
                                    <Text style={[styles.profileInitials, { color: colors.foreground }]}>L</Text>
                                </Pressable>
                            </View>
                        </View>
                    )}

                    {showHome && (
                        <>
                            <View style={styles.homeIntro}>
                                <Text style={[styles.sectionEyebrow, { color: colors.accent }]}>
                                    FEATURING MOUNT MEGATONG
                                </Text>
                                <Text style={[styles.homeIntroTitle, { color: colors.foreground }]}>
                                    Find your way outside.
                                </Text>
                                <Text style={[styles.homeIntroBody, { color: colors.secondary }]}>
                                    Explore Mount Megatong in Talaingod, Davao del Norte.
                                </Text>
                            </View>

                            <View style={styles.homeTrailCard}>
                                <View style={styles.homeTrailImageFrame}>
                                    <Image
                                        accessibilityLabel="Illustrative mountain landscape for Mount Megatong"
                                        resizeMode="cover"
                                        source={require('../../assets/images/Starting_page4.jpg')}
                                        style={styles.homeTrailImage}
                                    />
                                    <LinearGradient
                                        colors={['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.78)']}
                                        locations={[0, 0.42, 1]}
                                        style={styles.homeTrailImageShade}
                                    />
                                    <View style={styles.homeTrailImageTop}>
                                        <View style={styles.homeFeaturedTag}>
                                            <View style={[styles.tagDot, { backgroundColor: colors.accent }]} />
                                            <Text style={[styles.homeFeaturedTagText, { color: '#FFFFFF' }]}>
                                                MOUNTAIN ESCAPE
                                            </Text>
                                        </View>
                                        <Pressable
                                            accessibilityLabel={isSaved ? 'Remove Mount Megatong from saved' : 'Save Mount Megatong'}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: isSaved }}
                                            onPress={() => setIsSaved(!isSaved)}
                                            style={styles.homeSaveButton}
                                        >
                                            <Text style={[styles.homeSaveIcon, { color: '#FFFFFF' }]}>
                                                {isSaved ? '♥' : '♡'}
                                            </Text>
                                        </Pressable>
                                    </View>
                                    <View style={styles.homeHeroCopy}>
                                        <Text style={styles.homeHeroLocation}>
                                            TALAINGOD  ·  DAVAO DEL NORTE
                                        </Text>
                                        <Text style={styles.homeHeroTitle}>Mount Megatong</Text>
                                        <Text style={styles.homeHeroSubtitle}>
                                            Make your next climb a memorable one.
                                        </Text>
                                        <Pressable
                                            accessibilityLabel="View the Mount Megatong trail guide"
                                            accessibilityHint="Opens the Mount Megatong trail guide"
                                            accessibilityRole="button"
                                            onPress={() => setActiveTab('Trail Guide')}
                                            style={({ pressed }) => [
                                                styles.homeHeroButton,
                                                { backgroundColor: colors.accent },
                                                pressed && styles.buttonPressed,
                                            ]}
                                        >
                                            <Text style={[styles.homeHeroButtonText, { color: colors.accentText }]}>
                                                EXPLORE THE GUIDE
                                            </Text>
                                            <Image
                                                accessibilityIgnoresInvertColors
                                                source={require('../../assets/images/icons8-arrow-50 (1).png')}
                                                style={[styles.homeHeroButtonArrow, { tintColor: '#FFFFFF' }]}
                                            />
                                        </Pressable>
                                    </View>
                                </View>
                            </View>

                            <View style={styles.homeSectionHeading}>
                                <View>
                                    <Text style={[styles.sectionEyebrow, { color: colors.subtle }]}>
                                        MAKE A PLAN
                                    </Text>
                                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                                        Get ready to go
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.homeShortcuts}>
                                <Pressable
                                    accessibilityLabel="Open the Mount Megatong map"
                                    accessibilityRole="button"
                                    onPress={() => router.push('/mappage')}
                                    style={({ pressed }) => [
                                        styles.homeShortcut,
                                        { backgroundColor: colors.surface, borderColor: colors.border },
                                        pressed && styles.buttonPressed,
                                    ]}
                                >
                                    <View style={[styles.homeShortcutIconWrap, { backgroundColor: colors.accentSoft }]}>
                                        <Image
                                            source={HOME_NAV_ICONS.Map}
                                            style={[styles.homeShortcutIcon, { tintColor: colors.accent }]}
                                        />
                                    </View>
                                    <Text style={[styles.homeShortcutText, { color: colors.foreground }]}>OPEN MAP</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel="Start tracking a Mount Megatong hike"
                                    accessibilityRole="button"
                                    onPress={() => router.push('/hike_session')}
                                    style={({ pressed }) => [
                                        styles.homeShortcut,
                                        { backgroundColor: colors.surface, borderColor: colors.border },
                                        pressed && styles.buttonPressed,
                                    ]}
                                >
                                    <View style={[styles.homeShortcutIconWrap, { backgroundColor: colors.accentSoft }]}>
                                        <Image
                                            source={HOME_NAV_ICONS.Hike}
                                            style={[styles.homeShortcutIcon, { tintColor: colors.accent }]}
                                        />
                                    </View>
                                    <Text style={[styles.homeShortcutText, { color: colors.foreground }]}>START HIKE</Text>
                                </Pressable>
                            </View>

                            <View style={styles.homeSectionHeading}>
                                <View>
                                    <Text style={[styles.sectionEyebrow, { color: colors.subtle }]}>
                                        A QUICK REMINDER
                                    </Text>
                                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                                        Before you head out
                                    </Text>
                                </View>
                            </View>
                            <View style={[styles.homeSafetyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <View style={[styles.homeSafetyIconWrap, { backgroundColor: colors.accentSoft }]}>
                                    <Text style={[styles.homeSafetyIcon, { color: colors.accent }]}>!</Text>
                                </View>
                                <View style={styles.homeSafetyCopy}>
                                    <Text style={[styles.homeSafetyTitle, { color: colors.foreground }]}>
                                        Check in with a local guide
                                    </Text>
                                    <Text style={[styles.homeSafetyBody, { color: colors.secondary }]}>
                                        Confirm Mount Megatong access, weather, and trail conditions before your hike.
                                    </Text>
                                </View>
                            </View>
                            <View style={styles.homeSecondaryLinks}>
                                <Pressable
                                    accessibilityLabel="Open the Mount Megatong trail guide"
                                    accessibilityRole="button"
                                    onPress={() => setActiveTab('Trail Guide')}
                                    style={({ pressed }) => [
                                        styles.homeSecondaryLink,
                                        { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                        pressed && styles.buttonPressed,
                                    ]}
                                >
                                    <Text style={[styles.homeSecondaryLinkText, { color: colors.foreground }]}>TRAIL GUIDE</Text>
                                    <Text style={[styles.homeSecondaryLinkArrow, { color: colors.accent }]}>↗</Text>
                                </Pressable>
                                <Pressable
                                    accessibilityLabel="Open saved destinations"
                                    accessibilityRole="button"
                                    onPress={() => setActiveTab('Saved')}
                                    style={({ pressed }) => [
                                        styles.homeSecondaryLink,
                                        { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                        pressed && styles.buttonPressed,
                                    ]}
                                >
                                    <Text style={[styles.homeSecondaryLinkText, { color: colors.foreground }]}>SAVED PLACES</Text>
                                    <Text style={[styles.homeSecondaryLinkArrow, { color: colors.accent }]}>♡</Text>
                                </Pressable>
                            </View>
                        </>
                    )}

                    {showGuide && (
                        <>
                            <View style={styles.pageIntro}>
                                <Text style={[styles.eyebrow, { color: colors.accent }]}>PLAN WITH CARE</Text>
                                <Text style={[styles.pageTitle, { color: colors.foreground }]}>Mount Megatong</Text>
                                <Text style={[styles.pageDescription, { color: colors.secondary }]}>
                                    A few thoughtful checks can help you have a safer, more enjoyable hike.
                                </Text>
                            </View>

                            <View style={styles.guideHero}>
                                <Image
                                    accessibilityLabel="Mountain landscape for the Mount Megatong trail guide"
                                    resizeMode="cover"
                                    source={require('../../assets/images/Starting_page2.jpg')}
                                    style={styles.guideImage}
                                />
                                <LinearGradient
                                    colors={['transparent', 'rgba(0,0,0,0.82)']}
                                    style={styles.guideGradient}
                                />
                                <View style={styles.guideImageLabel}>
                                    <Text style={styles.guideImageLabelText}>MOUNT MEGATONG</Text>
                                </View>
                            </View>

                            <View style={[styles.noticeCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Text style={[styles.noticeEyebrow, { color: colors.accent }]}>TRAIL INFORMATION · NOT LIVE-VERIFIED</Text>
                                <Text style={[styles.noticeTitle, { color: colors.foreground }]}>Check with a local guide before you go.</Text>
                                <Text style={[styles.noticeBody, { color: colors.secondary }]}>
                                    Landas does not have verified distance, difficulty, elevation, estimated hiking time, or live weather and trail reports for this route. Confirm these details, access, and advisories with a local guide or local office before leaving.
                                </Text>
                            </View>

                            <Text style={[styles.checklistHeading, { color: colors.foreground }]}>Your pre-hike checklist</Text>
                            <View style={[styles.checklist, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <ChecklistItem
                                    number="01"
                                    title="Ask about current conditions"
                                    description="Check the weather, trail access, and any local advisories."
                                />
                                <ChecklistItem
                                    number="02"
                                    title="Plan with a local guide"
                                    description="Confirm your route and allow enough time for your group."
                                />
                                <ChecklistItem
                                    number="03"
                                    title="Pack the essentials"
                                    description="Bring water, suitable footwear, layers, and a charged phone."
                                />
                                <ChecklistItem
                                    number="04"
                                    title="Tell someone your plans"
                                    description="Share where you are going and when you expect to be back."
                                    last
                                />
                            </View>

                            <Pressable
                                accessibilityLabel="Start tracking a Mount Megatong hike"
                                accessibilityRole="button"
                                onPress={() => router.push('/hike_session')}
                                style={[styles.startHikeButton, { backgroundColor: colors.accent }]}
                            >
                                <Text style={[styles.startHikeButtonText, { color: colors.accentText }]}>
                                    START HIKING
                                </Text>
                                <Image
                                    accessibilityIgnoresInvertColors
                                    source={require('../../assets/images/icons8-arrow-50 (1).png')}
                                    style={[styles.startHikeButtonArrow, { tintColor: '#FFFFFF' }]}
                                />
                            </Pressable>

                            <Pressable
                                accessibilityRole="button"
                                onPress={() => setIsSaved(!isSaved)}
                                style={[
                                    styles.secondaryButton,
                                    { backgroundColor: colors.elevatedSurface, borderColor: colors.border },
                                ]}
                            >
                                <Text style={[styles.secondaryButtonText, { color: colors.foreground }]}>
                                    {isSaved ? 'SAVED TO YOUR LIST' : 'SAVE THIS DESTINATION'}
                                </Text>
                                <Text style={[styles.secondaryButtonArrow, { color: colors.accent }, isSaved && styles.savedIcon]}>
                                    {isSaved ? '♥' : '♡'}
                                </Text>
                            </Pressable>
                        </>
                    )}

                    {activeTab === 'Saved' && (
                        <>
                            <View style={styles.pageIntro}>
                                <Text style={[styles.eyebrow, { color: colors.accent }]}>YOUR COLLECTION</Text>
                                <Text style={[styles.pageTitle, { color: colors.foreground }]}>Saved destination</Text>
                                <Text style={[styles.pageDescription, { color: colors.secondary }]}>
                                    Keep Mount Megatong close while you plan your next hike.
                                </Text>
                            </View>
                            {isSaved ? (
                                <Pressable
                                    accessibilityRole="button"
                                    onPress={() => setActiveTab('Trail Guide')}
                                    style={[
                                        styles.savedDestinationCard,
                                        { backgroundColor: colors.surface, borderColor: colors.border },
                                    ]}
                                >
                                    <Image
                                        accessibilityLabel="Mountain destination"
                                        resizeMode="cover"
                                        source={require('../../assets/images/fpasspic.png')}
                                        style={styles.savedDestinationImage}
                                    />
                                    <View style={styles.savedDestinationCopy}>
                                        <Text style={[styles.sectionEyebrow, { color: colors.subtle }]}>YOUR NEXT ADVENTURE</Text>
                                        <Text style={[styles.savedDestinationName, { color: colors.foreground }]}>Mount Megatong</Text>
                                        <View style={styles.savedDestinationLinkRow}>
                                            <Text style={[styles.savedDestinationLink, { color: colors.accent }]}>
                                                OPEN TRAIL GUIDE
                                            </Text>
                                            <Image
                                                accessibilityIgnoresInvertColors
                                                source={require('../../assets/images/icons8-arrow-50 (1).png')}
                                                style={[styles.savedDestinationLinkArrow, { tintColor: colors.accent }]}
                                            />
                                        </View>
                                    </View>
                                    <Text style={[styles.savedHeart, { color: '#FFFFFF' }]}>♥</Text>
                                </Pressable>
                            ) : (
                                <View style={[styles.emptyState, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                    <Text style={[styles.emptyIcon, { color: colors.accent }]}>♡</Text>
                                    <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Nothing saved just yet</Text>
                                    <Text style={[styles.emptyDescription, { color: colors.secondary }]}>
                                        Save Mount Megatong from Home or the Trail Guide to keep it here.
                                    </Text>
                                    <Pressable
                                        accessibilityRole="button"
                                        onPress={() => setActiveTab('Home')}
                                        style={styles.emptyButton}
                                    >
                                        <Text style={styles.emptyButtonText}>BACK TO HOME</Text>
                                    </Pressable>
                                </View>
                            )}
                        </>
                    )}
                </ScrollView>


            </View>
        </SafeAreaView>
    );
};

type ChecklistItemProps = {
    number: string;
    title: string;
    description: string;
    last?: boolean;
};

const ChecklistItem = ({ number, title, description, last = false }: ChecklistItemProps) => {
    const { colors } = useTheme();

    return (
    <View style={[styles.checklistItem, { borderBottomColor: colors.border }, last && styles.lastChecklistItem]}>
        <Text style={[styles.checklistNumber, { color: colors.accent }]}>{number}</Text>
        <View style={styles.checklistCopy}>
            <Text style={[styles.checklistTitle, { color: colors.foreground }]}>{title}</Text>
            <Text style={[styles.checklistDescription, { color: colors.secondary }]}>{description}</Text>
        </View>
    </View>
    );
};

export default Homepage;

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#080A08',
    },
    page: {
        flex: 1,
        position: 'relative',
        backgroundColor: '#080A08',
    },
    scrollContent: {
        paddingBottom: spacing.card,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        paddingTop: 10,
    },
    headerBrand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    headerLogo: {
        width: 38,
        height: 38,
        resizeMode: 'contain',
    },
    wordmark: {
        fontSize: 27,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    wordmarkLight: {
        color: '#FFFFFF',
    },
    wordmarkGreen: {
        color: '#19F000',
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    homeHeader: {
        marginHorizontal: spacing.screen,
        marginTop: 12,
        marginBottom: spacing.section,
    },
    homeHeaderTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    homeBrand: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    homeLogo: {
        width: 40,
        height: 40,
        resizeMode: 'contain',
    },
    homeHeaderIcon: {
        width: 19,
        height: 19,
        resizeMode: 'contain',
    },
    searchBar: {
        height: 50,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginTop: 16,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderRadius: 17,
    },
    searchIcon: {
        fontSize: 22,
        fontWeight: '700',
    },
    searchInput: {
        flex: 1,
        fontSize: 12,
        paddingVertical: 0,
    },
    settingsBadge: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 20,
        backgroundColor: '#151A15',
    },
    settingsIcon: {
        color: '#19F000',
        fontSize: 20,
    },
    profileBadge: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 20,
        backgroundColor: '#151A15',
    },
    profileInitials: {
        color: '#19F000',
        fontSize: 15,
        fontWeight: '800',
    },
    intro: {
        paddingHorizontal: 24,
        marginTop: 30,
    },
    eyebrow: {
        color: '#19F000',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 1.7,
    },
    introTitle: {
        marginTop: 8,
        color: '#FFFFFF',
        fontSize: 30,
        fontWeight: '800',
        lineHeight: 36,
        letterSpacing: -0.5,
    },
    introBody: {
        marginTop: 9,
        color: '#A0A49F',
        fontSize: 13,
    },
    homeIntro: {
        marginHorizontal: 22,
        marginBottom: 20,
    },
    homeIntroTitle: {
        marginTop: 7,
        fontSize: typeScale.title,
        fontWeight: '800',
        letterSpacing: -1,
    },
    homeIntroBody: {
        marginTop: 7,
        fontSize: 13,
        lineHeight: 20,
    },
    homeShortcuts: {
        flexDirection: 'row',
        gap: 12,
        marginHorizontal: 20,
        marginTop: 0,
    },
    homeShortcut: {
        flex: 1,
        minHeight: 92,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 6,
        paddingVertical: 12,
        borderWidth: 1,
        borderRadius: 22,
    },
    homeShortcutIconWrap: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
    },
    homeShortcutIcon: {
        width: 21,
        height: 21,
        resizeMode: 'contain',
    },
    homeShortcutText: {
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 0.45,
    },
    homeSectionHeading: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        marginHorizontal: 22,
        marginTop: 28,
        marginBottom: 14,
    },
    homeTrailCard: {
        marginHorizontal: 18,
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: radius.hero,
        backgroundColor: '#151A15',
    },
    homeTrailImageFrame: {
        height: 365,
        position: 'relative',
    },
    homeTrailImage: {
        ...StyleSheet.absoluteFill,
        width: '100%',
        height: '100%',
    },
    homeTrailImageShade: {
        ...StyleSheet.absoluteFill,
    },
    homeTrailImageTop: {
        position: 'absolute',
        top: 16,
        right: 16,
        left: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    homeFeaturedTag: {
        minHeight: 32,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 12,
        borderRadius: 18,
        backgroundColor: 'rgba(8, 10, 8, 0.72)',
    },
    homeFeaturedTagText: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    homeSaveButton: {
        width: 42,
        height: 42,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 21,
        backgroundColor: 'rgba(8, 10, 8, 0.72)',
    },
    homeSaveIcon: {
        fontSize: 25,
        lineHeight: 30,
    },
    homeHeroCopy: {
        position: 'absolute',
        right: 20,
        bottom: 20,
        left: 20,
    },
    homeHeroLocation: {
        color: 'rgba(255, 255, 255, 0.82)',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 1.15,
    },
    homeHeroTitle: {
        marginTop: 6,
        color: '#FFFFFF',
        fontSize: 33,
        fontWeight: '900',
        letterSpacing: -0.9,
    },
    homeHeroSubtitle: {
        marginTop: 3,
        color: 'rgba(255, 255, 255, 0.86)',
        fontSize: 12,
        lineHeight: 18,
    },
    homeHeroButton: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        alignSelf: 'flex-start',
        marginTop: 14,
        paddingHorizontal: 16,
        borderRadius: 14,
    },
    homeHeroButtonText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    homeHeroButtonArrow: {
        width: 14,
        height: 14,
    },
    homeSafetyCard: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginHorizontal: 20,
        padding: 15,
        borderWidth: 1,
        borderRadius: radius.card,
    },
    homeSafetyIconWrap: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    homeSafetyIcon: {
        fontSize: 18,
        fontWeight: '900',
    },
    homeSafetyCopy: {
        flex: 1,
    },
    homeSafetyTitle: {
        fontSize: 13,
        fontWeight: '800',
    },
    homeSafetyBody: {
        marginTop: 4,
        fontSize: 11,
        lineHeight: 16,
    },
    homeSecondaryLinks: {
        flexDirection: 'row',
        gap: 10,
        marginHorizontal: 20,
        marginTop: 14,
    },
    homeSecondaryLink: {
        flex: 1,
        minHeight: 50,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderRadius: radius.control,
    },
    homeSecondaryLinkText: {
        flexShrink: 1,
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.35,
    },
    homeSecondaryLinkArrow: {
        fontSize: 17,
        fontWeight: '800',
    },
    destinationCard: {
        height: 315,
        marginHorizontal: 20,
        marginTop: 22,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#2A312A',
        borderRadius: 22,
        backgroundColor: '#161B16',
    },
    destinationImage: {
        ...StyleSheet.absoluteFill,
        width: '100%',
        height: '100%',
    },
    destinationGradient: {
        ...StyleSheet.absoluteFill,
    },
    destinationTopRow: {
        position: 'absolute',
        top: 14,
        right: 14,
        left: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    destinationTag: {
        height: 30,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 11,
        borderRadius: 16,
        backgroundColor: 'rgba(8, 10, 8, 0.75)',
    },
    tagDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#19F000',
    },
    destinationTagText: {
        color: '#F2F4F1',
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 0.9,
    },
    saveButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.25)',
        borderRadius: 20,
        backgroundColor: 'rgba(8,10,8,0.62)',
    },
    saveIcon: {
        color: '#FFFFFF',
        fontSize: 23,
        lineHeight: 26,
    },
    savedIcon: {
        color: '#19F000',
    },
    destinationCopy: {
        position: 'absolute',
        right: 18,
        bottom: 18,
        left: 18,
    },
    destinationEyebrow: {
        color: '#D5E4D1',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 1.2,
    },
    destinationName: {
        marginTop: 5,
        color: '#FFFFFF',
        fontSize: 29,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    destinationDescription: {
        marginTop: 3,
        color: '#E1E4E0',
        fontSize: 12,
    },
    primaryButton: {
        height: 42,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        alignSelf: 'flex-start',
        gap: 12,
        marginTop: 14,
        paddingHorizontal: 15,
        borderRadius: 11,
        backgroundColor: '#19F000',
    },
    buttonPressed: {
        opacity: 0.78,
    },
    quickActions: {
        flexDirection: 'row',
        gap: 10,
        marginHorizontal: 20,
        marginTop: 14,
    },
    quickAction: {
        minHeight: 76,
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        paddingHorizontal: 11,
        borderWidth: 1,
        borderColor: '#293229',
        borderRadius: 16,
        backgroundColor: '#101310',
    },
    quickActionIconWrap: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        backgroundColor: '#1A2618',
    },
    quickActionIcon: {
        width: 19,
        height: 19,
        resizeMode: 'contain',
    },
    quickActionCopy: {
        flex: 1,
    },
    quickActionTitle: {
        fontSize: 11,
        fontWeight: '800',
    },
    quickActionBody: {
        marginTop: 3,
        fontSize: 9,
        lineHeight: 13,
    },
    quickActionArrow: {
        fontSize: 22,
        fontWeight: '400',
    },
    primaryButtonText: {
        color: '#071006',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    primaryButtonArrow: {
        color: '#071006',
        fontSize: 16,
        fontWeight: '700',
    },
    sectionHeading: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: 24,
        marginTop: 27,
        marginBottom: 13,
    },
    sectionEyebrow: {
        color: '#7D847C',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 1.4,
    },
    sectionTitle: {
        marginTop: 4,
        color: '#FFFFFF',
        fontSize: 19,
        fontWeight: '700',
    },
    sectionDecoration: {
        color: '#19F000',
        fontSize: 20,
    },
    tipCard: {
        flexDirection: 'row',
        alignItems: 'center',
        marginHorizontal: 20,
        marginBottom: 10,
        padding: 14,
        borderWidth: 1,
        borderColor: '#242A24',
        borderRadius: 14,
        backgroundColor: '#111411',
    },
    tipIconWrap: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
        borderRadius: 12,
        backgroundColor: '#1A2618',
    },
    tipIcon: {
        color: '#19F000',
        fontSize: 21,
    },
    tipCopy: {
        flex: 1,
    },
    tipTitle: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '700',
    },
    tipBody: {
        marginTop: 4,
        color: '#999F98',
        fontSize: 11,
        lineHeight: 16,
    },
    secondaryButton: {
        height: 46,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        marginHorizontal: 20,
        marginTop: 8,
        borderWidth: 1,
        borderColor: '#394338',
        borderRadius: 12,
        backgroundColor: '#141914',
    },
    secondaryButtonText: {
        color: '#E7EAE5',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.7,
    },
    secondaryButtonArrow: {
        color: '#19F000',
        fontSize: 17,
        fontWeight: '700',
    },
    pageIntro: {
        paddingHorizontal: 24,
        marginTop: 27,
        marginBottom: 20,
    },
    pageTitle: {
        marginTop: 7,
        color: '#FFFFFF',
        fontSize: 27,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    pageDescription: {
        marginTop: 7,
        color: '#A0A49F',
        fontSize: 12,
        lineHeight: 18,
    },
    guideHero: {
        height: 190,
        marginHorizontal: 20,
        overflow: 'hidden',
        borderRadius: 18,
        backgroundColor: '#161B16',
    },
    guideImage: {
        ...StyleSheet.absoluteFill,
        width: '100%',
        height: '100%',
    },
    guideGradient: {
        ...StyleSheet.absoluteFill,
    },
    guideImageLabel: {
        position: 'absolute',
        bottom: 14,
        left: 15,
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 14,
        backgroundColor: 'rgba(0,0,0,0.62)',
    },
    guideImageLabelText: {
        color: '#FFFFFF',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    noticeCard: {
        marginHorizontal: 20,
        marginTop: 17,
        padding: 16,
        borderWidth: 1,
        borderColor: '#354333',
        borderRadius: 15,
        backgroundColor: '#141B13',
    },
    noticeEyebrow: {
        color: '#19F000',
        fontSize: 8,
        fontWeight: '800',
        letterSpacing: 1.4,
    },
    noticeTitle: {
        marginTop: 7,
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    noticeBody: {
        marginTop: 6,
        color: '#AEB5AB',
        fontSize: 11,
        lineHeight: 17,
    },
    checklistHeading: {
        marginHorizontal: 24,
        marginTop: 23,
        marginBottom: 7,
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '700',
    },
    checklist: {
        marginHorizontal: 20,
        paddingHorizontal: 14,
        paddingTop: 4,
        borderWidth: 1,
        borderColor: '#252B25',
        borderRadius: 15,
        backgroundColor: '#111411',
    },
    startHikeButton: {
        height: 48,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        marginHorizontal: 20,
        marginTop: 14,
        borderRadius: 12,
    },
    startHikeButtonText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    startHikeButtonArrow: {
        width: 14,
        height: 14,
    },
    checklistItem: {
        flexDirection: 'row',
        paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#2A302A',
    },
    lastChecklistItem: {
        borderBottomWidth: 0,
    },
    checklistNumber: {
        width: 35,
        paddingTop: 1,
        color: '#19F000',
        fontSize: 10,
        fontWeight: '800',
    },
    checklistCopy: {
        flex: 1,
    },
    checklistTitle: {
        color: '#F2F4F1',
        fontSize: 12,
        fontWeight: '700',
    },
    checklistDescription: {
        marginTop: 4,
        color: '#929991',
        fontSize: 10,
        lineHeight: 15,
    },
    savedDestinationCard: {
        marginHorizontal: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#282D28',
        borderRadius: 16,
        backgroundColor: '#121512',
    },
    savedDestinationImage: {
        width: '100%',
        height: 175,
    },
    savedDestinationCopy: {
        paddingHorizontal: 15,
        paddingTop: 13,
        paddingBottom: 16,
    },
    savedDestinationName: {
        marginTop: 5,
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
    },
    savedDestinationLinkRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 10,
    },
    savedDestinationLink: {
        color: '#19F000',
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    savedDestinationLinkArrow: {
        width: 11,
        height: 11,
    },
    savedHeart: {
        position: 'absolute',
        top: 12,
        right: 13,
        color: '#19F000',
        fontSize: 23,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 20,
        marginTop: 8,
        paddingHorizontal: 22,
        paddingVertical: 34,
        borderWidth: 1,
        borderColor: '#252B25',
        borderRadius: 16,
        backgroundColor: '#111411',
    },
    emptyIcon: {
        color: '#19F000',
        fontSize: 31,
    },
    emptyTitle: {
        marginTop: 8,
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
    },
    emptyDescription: {
        marginTop: 5,
        color: '#969C95',
        fontSize: 11,
        lineHeight: 16,
        textAlign: 'center',
    },
    emptyButton: {
        marginTop: 17,
        paddingHorizontal: 15,
        paddingVertical: 11,
        borderRadius: 10,
        backgroundColor: '#19F000',
    },
    emptyButtonText: {
        color: '#071006',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },

});
