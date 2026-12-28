import { Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import {
    Animated,
    Easing,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { ThemeProvider, useTheme } from '../contexts/ThemeContext';
import AppTabBar from '../components/AppTabBar';

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({
    duration: 500,
    fade: true,
});

const LaunchAnimation = ({ onComplete }: { onComplete: () => void }) => {
    const { height: screenHeight } = useWindowDimensions();
    const [logoOpacity] = useState(() => new Animated.Value(0));
    const [logoScale] = useState(() => new Animated.Value(0.72));
    const [logoTranslateY] = useState(
        () => new Animated.Value(Math.max(0, screenHeight * 0.31 - 71)),
    );
    const [progressBarValue] = useState(() => new Animated.Value(0));
    const [progressBarOpacity] = useState(() => new Animated.Value(0));
    const [wordmarkOpacity] = useState(() => new Animated.Value(0));
    const [wordmarkTranslateY] = useState(() => new Animated.Value(12));
    const [taglineOpacity] = useState(() => new Animated.Value(0));
    const [taglineTranslateY] = useState(() => new Animated.Value(16));
    const [screenOpacity] = useState(() => new Animated.Value(1));
    const [isExiting, setIsExiting] = useState(false);

    useEffect(() => {
        const entrance = Animated.sequence([
            Animated.delay(100),
            Animated.timing(logoOpacity, {
                toValue: 1,
                duration: 450,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.delay(150),
            Animated.timing(progressBarOpacity, {
                toValue: 1,
                duration: 100,
                useNativeDriver: true,
            }),
            Animated.timing(progressBarValue, {
                toValue: 1,
                duration: 800,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }),
            Animated.parallel([
                Animated.timing(logoScale, {
                    toValue: 1,
                    duration: 950,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
                Animated.timing(logoTranslateY, {
                    toValue: 0,
                    duration: 950,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
                Animated.timing(progressBarOpacity, {
                    toValue: 0,
                    duration: 300,
                    useNativeDriver: true,
                }),
            ]),
            Animated.delay(100),
            Animated.parallel([
                Animated.timing(wordmarkOpacity, {
                    toValue: 1,
                    duration: 550,
                    useNativeDriver: true,
                }),
                Animated.timing(wordmarkTranslateY, {
                    toValue: 0,
                    duration: 550,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
            ]),
            Animated.parallel([
                Animated.timing(taglineOpacity, {
                    toValue: 1,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(taglineTranslateY, {
                    toValue: 0,
                    duration: 800,
                    easing: Easing.out(Easing.cubic),
                    useNativeDriver: true,
                }),
            ]),
        ]);
        entrance.start();

        return () => entrance.stop();
    }, [
        logoOpacity,
        logoScale,
        logoTranslateY,
        progressBarOpacity,
        progressBarValue,
        taglineOpacity,
        taglineTranslateY,
        wordmarkOpacity,
        wordmarkTranslateY,
    ]);

    useEffect(() => {
        if (!isExiting) {
            return;
        }

        const fade = Animated.timing(screenOpacity, {
            toValue: 0,
            duration: 450,
            easing: Easing.in(Easing.cubic),
            useNativeDriver: true,
        });

        fade.start(({ finished }) => {
            if (finished) {
                onComplete();
            }
        });

        return () => fade.stop();
    }, [isExiting, onComplete, screenOpacity]);

    return (
        <Animated.View
            accessibilityViewIsModal
            pointerEvents="auto"
            style={[styles.launchContainer, { opacity: screenOpacity }]}
        >
            <View style={styles.launchScene}>
                <LinearGradient
                    colors={['#000000', '#070D08', '#000000']}
                    locations={[0, 0.5, 1]}
                    style={styles.launchBackground}
                />
                <View
                    pointerEvents="none"
                    style={[styles.topographicScene, styles.topographicTopRight]}
                >
                    <View style={styles.contourOne} />
                    <View style={styles.contourTwo} />
                    <View style={styles.contourThree} />
                </View>
                <View
                    pointerEvents="none"
                    style={[styles.topographicScene, styles.topographicBottomLeft]}
                >
                    <View style={styles.contourOne} />
                    <View style={styles.contourTwo} />
                    <View style={styles.contourThree} />
                </View>
                <View style={styles.logoWrap}>
                    <Animated.View
                        style={[
                            styles.brandLogoEntrance,
                            {
                                opacity: logoOpacity,
                                transform: [
                                    { translateY: logoTranslateY },
                                    { scale: logoScale },
                                ],
                            },
                        ]}
                    >
                        <Image
                            accessibilityLabel="Landas mountain logo"
                            contentFit="contain"
                            source={require('../../assets/images/LANDAS LOGO.png')}
                            style={styles.brandLogo}
                        />
                    </Animated.View>
                    <Animated.View
                        style={{
                            opacity: wordmarkOpacity,
                            transform: [{ translateY: wordmarkTranslateY }],
                        }}
                    >
                        <Text style={styles.brandWordmark}>
                            <Text style={styles.brandWordmarkWhite}>LAN</Text>
                            <Text style={styles.brandWordmarkGreen}>DAS</Text>
                        </Text>
                    </Animated.View>
                </View>
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.progressBarTrack,
                        { opacity: progressBarOpacity },
                    ]}
                >
                    <Animated.View
                        style={[
                            styles.progressBarFill,
                            {
                                width: progressBarValue.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0, 180],
                                    extrapolate: 'clamp',
                                }),
                            },
                        ]}
                    />
                </Animated.View>

                <Animated.View
                    style={[
                        styles.welcomeCopy,
                        {
                            opacity: taglineOpacity,
                            transform: [{ translateY: taglineTranslateY }],
                        },
                    ]}
                >
                    <Text style={styles.welcomeTitle}>Welcome to Landas</Text>
                    <Text style={styles.welcomeSubtitle}>
                        Discover trails. Explore farther.
                    </Text>
                    <Pressable
                        accessibilityRole="button"
                        disabled={isExiting}
                        onPress={() => setIsExiting(true)}
                        style={styles.continueButton}
                    >
                        <Text style={styles.continueButtonText}>Get started</Text>
                    </Pressable>
                    <Text style={styles.legalDisclaimer}>
                        By continuing, you agree to our Privacy Policy and Terms of Use
                    </Text>
                </Animated.View>

            </View>
        </Animated.View>
    );
};

const RootNavigator = () => {
    const { colors, isReady } = useTheme();
    const pathname = usePathname();
    const [showLaunch, setShowLaunch] = useState(true);
    const [fontsLoaded] = useFonts({ Poppins_700Bold });
    const launchReady = isReady && fontsLoaded;

    useEffect(() => {
        if (launchReady) {
            void SplashScreen.hideAsync();
        }
    }, [launchReady]);

    if (!launchReady) {
        return <View style={{ flex: 1, backgroundColor: colors.background }} />;
    }

    return (
        <View style={{ flex: 1, backgroundColor: colors.background }}>
            <Stack
                screenOptions={{
                    contentStyle: { backgroundColor: colors.background },
                    headerShown: false,
                }}
                style={{ flex: 1 }}
            />
            {!showLaunch && pathname !== '/hazard_report' ? <AppTabBar /> : null}
            {showLaunch ? (
                <LaunchAnimation
                    onComplete={() => {
                        setShowLaunch(false);
                        router.replace('/starting_page');
                    }}
                />
            ) : null}
        </View>
    );
};

const RootLayout = () => (
    <ThemeProvider>
        <RootNavigator />
    </ThemeProvider>
);

export default RootLayout;

const styles = StyleSheet.create({
    launchContainer: {
        ...StyleSheet.absoluteFill,
        backgroundColor: '#000000',
        zIndex: 100,
    },
    launchScene: {
        flex: 1,
        overflow: 'hidden',
    },
    launchBackground: {
        ...StyleSheet.absoluteFill,
    },
    progressBarTrack: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: 180,
        height: 5,
        marginTop: 82,
        marginLeft: -90,
        overflow: 'hidden',
        borderRadius: 3,
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
    },
    progressBarFill: {
        height: '100%',
        borderRadius: 3,
        backgroundColor: '#02af0b',
    },
    topographicScene: {
        position: 'absolute',
        width: 480,
        height: 480,
    },
    topographicTopRight: {
        top: -245,
        right: -255,
    },
    topographicBottomLeft: {
        bottom: -255,
        left: -255,
    },
    contourOne: {
        position: 'absolute',
        width: 480,
        height: 480,
        left: 0,
        top: 0,
        borderRadius: 240,
        borderWidth: 1.2,
        borderColor: 'rgba(95, 232, 121, 0.16)',
    },
    contourTwo: {
        position: 'absolute',
        width: 360,
        height: 360,
        left: 60,
        top: 60,
        borderRadius: 180,
        borderWidth: 1.2,
        borderColor: 'rgba(95, 232, 121, 0.12)',
    },
    contourThree: {
        position: 'absolute',
        width: 240,
        height: 240,
        left: 120,
        top: 120,
        borderRadius: 120,
        borderWidth: 1.2,
        borderColor: 'rgba(95, 232, 121, 0.09)',
    },
    routeLine: {
        position: 'absolute',
        width: 110,
        height: 170,
        left: 126,
        bottom: 28,
        borderLeftWidth: 2,
        borderColor: '#19F000',
        borderRadius: 55,
        transform: [{ rotate: '-18deg' }],
        opacity: 0.72,
    },
    routeStart: {
        position: 'absolute',
        width: 10,
        height: 10,
        left: -6,
        bottom: -2,
        borderRadius: 5,
        backgroundColor: '#F4F5F3',
        borderWidth: 2,
        borderColor: '#19F000',
    },
    routeEnd: {
        position: 'absolute',
        width: 8,
        height: 8,
        right: 34,
        top: -4,
        borderRadius: 4,
        backgroundColor: '#19F000',
    },
    mountainOne: {
        position: 'absolute',
        width: 190,
        height: 190,
        left: -62,
        bottom: -44,
        backgroundColor: '#1A2618',
        transform: [{ rotate: '45deg' }],
        borderRadius: 12,
    },
    mountainTwo: {
        position: 'absolute',
        width: 220,
        height: 220,
        right: -88,
        bottom: -76,
        backgroundColor: '#243022',
        transform: [{ rotate: '45deg' }],
        borderRadius: 14,
    },
    mountainThree: {
        position: 'absolute',
        width: 120,
        height: 120,
        left: 120,
        bottom: 18,
        backgroundColor: '#111711',
        transform: [{ rotate: '45deg' }],
        borderRadius: 10,
    },
    hiker: {
        position: 'absolute',
        width: 108,
        height: 164,
        left: 126,
        bottom: 82,
    },
    hikerShadow: {
        position: 'absolute',
        width: 78,
        height: 12,
        left: 12,
        bottom: 0,
        borderRadius: 40,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
    },
    hikerPole: {
        position: 'absolute',
        width: 3,
        height: 92,
        right: 7,
        bottom: 6,
        borderRadius: 2,
        backgroundColor: '#BFC6BC',
        transform: [{ rotate: '-12deg' }],
    },
    hikerPack: {
        position: 'absolute',
        width: 37,
        height: 58,
        left: 10,
        top: 43,
        borderRadius: 13,
        borderTopRightRadius: 8,
        backgroundColor: '#19F000',
        borderWidth: 2,
        borderColor: '#087A08',
    },
    hikerPackPocket: {
        position: 'absolute',
        width: 24,
        height: 19,
        left: 15,
        top: 69,
        borderRadius: 6,
        backgroundColor: '#117D0B',
        borderWidth: 1,
        borderColor: 'rgba(244, 245, 243, 0.2)',
    },
    hikerStrap: {
        position: 'absolute',
        width: 7,
        height: 44,
        left: 41,
        top: 46,
        borderRadius: 4,
        backgroundColor: '#D9DED7',
        transform: [{ rotate: '-8deg' }],
        zIndex: 2,
    },
    hikerNeck: {
        position: 'absolute',
        width: 12,
        height: 13,
        left: 53,
        top: 31,
        borderRadius: 5,
        backgroundColor: '#D9B99A',
        zIndex: 3,
    },
    hikerHead: {
        position: 'absolute',
        width: 27,
        height: 29,
        left: 47,
        top: 7,
        borderRadius: 14,
        backgroundColor: '#D9B99A',
        zIndex: 3,
    },
    hikerHat: {
        position: 'absolute',
        width: 31,
        height: 13,
        left: 45,
        top: 3,
        borderTopLeftRadius: 15,
        borderTopRightRadius: 15,
        borderBottomLeftRadius: 4,
        borderBottomRightRadius: 4,
        backgroundColor: '#19F000',
        zIndex: 4,
    },
    hikerHatBrim: {
        position: 'absolute',
        width: 39,
        height: 4,
        left: 41,
        top: 13,
        borderRadius: 3,
        backgroundColor: '#117D0B',
        zIndex: 5,
    },
    hikerTorso: {
        position: 'absolute',
        width: 37,
        height: 57,
        left: 43,
        top: 39,
        borderRadius: 13,
        borderBottomLeftRadius: 8,
        borderBottomRightRadius: 8,
        backgroundColor: '#E5E9E1',
        transform: [{ rotate: '-6deg' }],
        zIndex: 3,
    },
    hikerJacketZip: {
        position: 'absolute',
        width: 2,
        height: 43,
        left: 61,
        top: 47,
        borderRadius: 1,
        backgroundColor: '#8E9A89',
        zIndex: 4,
    },
    hikerBelt: {
        position: 'absolute',
        width: 33,
        height: 6,
        left: 45,
        top: 88,
        borderRadius: 3,
        backgroundColor: '#263126',
        zIndex: 4,
    },
    hikerArmBack: {
        position: 'absolute',
        width: 11,
        height: 34,
        left: 37,
        top: 48,
        borderRadius: 7,
        backgroundColor: '#D9DED7',
        transform: [{ rotate: '24deg' }],
        zIndex: 2,
    },
    hikerHandBack: {
        position: 'absolute',
        width: 10,
        height: 11,
        left: 30,
        top: 75,
        borderRadius: 5,
        backgroundColor: '#D9B99A',
        zIndex: 3,
    },
    hikerArmFront: {
        position: 'absolute',
        width: 11,
        height: 34,
        left: 72,
        top: 50,
        borderRadius: 7,
        backgroundColor: '#E5E9E1',
        transform: [{ rotate: '-22deg' }],
        zIndex: 4,
    },
    hikerHandFront: {
        position: 'absolute',
        width: 10,
        height: 11,
        left: 79,
        top: 76,
        borderRadius: 5,
        backgroundColor: '#D9B99A',
        zIndex: 5,
    },
    hikerThighBack: {
        position: 'absolute',
        width: 14,
        height: 32,
        left: 43,
        top: 93,
        borderRadius: 8,
        backgroundColor: '#52604F',
        transform: [{ rotate: '11deg' }],
        zIndex: 2,
    },
    hikerShinBack: {
        position: 'absolute',
        width: 12,
        height: 28,
        left: 38,
        top: 119,
        borderRadius: 7,
        backgroundColor: '#BFC6BC',
        transform: [{ rotate: '-8deg' }],
        zIndex: 2,
    },
    hikerBootBack: {
        position: 'absolute',
        width: 21,
        height: 10,
        left: 28,
        bottom: 8,
        borderRadius: 5,
        backgroundColor: '#202820',
        transform: [{ rotate: '-8deg' }],
        zIndex: 3,
    },
    hikerThighFront: {
        position: 'absolute',
        width: 15,
        height: 34,
        left: 61,
        top: 92,
        borderRadius: 8,
        backgroundColor: '#52604F',
        transform: [{ rotate: '-13deg' }],
        zIndex: 4,
    },
    hikerShinFront: {
        position: 'absolute',
        width: 12,
        height: 30,
        left: 66,
        top: 119,
        borderRadius: 7,
        backgroundColor: '#D9DED7',
        transform: [{ rotate: '9deg' }],
        zIndex: 4,
    },
    hikerBootFront: {
        position: 'absolute',
        width: 22,
        height: 11,
        left: 68,
        bottom: 7,
        borderRadius: 6,
        backgroundColor: '#19F000',
        transform: [{ rotate: '8deg' }],
        zIndex: 5,
    },
    launchTopLogo: {
        position: 'absolute',
        top: 64,
        alignSelf: 'center',
        fontSize: 34,
        lineHeight: 42,
        letterSpacing: 5,
        fontFamily: 'Poppins_700Bold',
        textShadowColor: 'rgba(0, 0, 0, 0.35)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 8,
    },
    launchLogoWhite: {
        color: '#F4F5F3',
    },
    launchLogoGreen: {
        color: '#19F000',
    },
    launchFooter: {
        position: 'absolute',
        left: 28,
        right: 28,
        bottom: 54,
    },
    launchTagline: {
        color: '#FFFFFF',
        fontSize: 48,
        lineHeight: 54,
        letterSpacing: -1.5,
        fontFamily: 'Poppins_700Bold',
        textShadowColor: 'rgba(0, 0, 0, 0.32)',
        textShadowOffset: { width: 0, height: 3 },
        textShadowRadius: 10,
    },
    logoHalo: {
        position: 'absolute',
        width: 310,
        height: 310,
        top: '21%',
        alignSelf: 'center',
        borderRadius: 155,
        backgroundColor: 'rgba(25, 240, 0, 0.045)',
    },
    logoRingOuter: {
        position: 'absolute',
        width: 350,
        height: 350,
        top: '18%',
        alignSelf: 'center',
        borderRadius: 175,
        borderWidth: 1,
        borderColor: 'rgba(25, 240, 0, 0.12)',
    },
    logoRingInner: {
        position: 'absolute',
        width: 270,
        height: 270,
        top: '24%',
        alignSelf: 'center',
        borderRadius: 135,
        borderWidth: 1,
        borderColor: 'rgba(244, 245, 243, 0.08)',
    },
    logoWrap: {
        position: 'absolute',
        top: '19%',
        alignSelf: 'center',
        width: 300,
        height: 210,
        alignItems: 'center',
    },
    brandLogoEntrance: {
        width: '100%',
        height: 142,
    },
    brandLogo: {
        width: '100%',
        height: 142,
        tintColor: '#02af0b',
    },
    brandWordmark: {
        marginTop: 0,
        fontWeight: 'bold',
        fontFamily: 'Poppins_700Bold',
        fontSize: 50,
        lineHeight: 60,
        textShadowColor: 'rgba(0, 0, 0, 0.6)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 5,
    },
    brandWordmarkWhite: {
        color: '#FFFFFF',
    },
    brandWordmarkGreen: {
        color: '#02af0b',
    },
    welcomeCopy: {
        position: 'absolute',
        left: 24,
        right: 24,
        bottom: 116,
        alignItems: 'center',
    },
    welcomeTitle: {
        marginTop: 16,
        color: '#FFFFFF',
        fontSize: 27,
        lineHeight: 36,
        letterSpacing: -0.5,
        textAlign: 'center',
        fontFamily: 'Poppins_700Bold',
    },
    welcomeSubtitle: {
        marginTop: 5,
        color: '#C4CEC6',
        fontSize: 15,
        lineHeight: 22,
        textAlign: 'center',
    },
    continueButton: {
        minWidth: 220,
        minHeight: 56,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 24,
        paddingHorizontal: 32,
        borderRadius: 26,
        backgroundColor: '#02af0b',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.18)',
        shadowColor: '#02af0b',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
        elevation: 4,
    },
    continueButtonText: {
        color: '#07120A',
        fontSize: 15,
        lineHeight: 21,
        fontFamily: 'Poppins_700Bold',
    },
    legalDisclaimer: {
        marginTop: 12,
        paddingHorizontal: 12,
        color: '#AEBBB1',
        fontSize: 11,
        lineHeight: 16,
        textAlign: 'center',
    },
});
