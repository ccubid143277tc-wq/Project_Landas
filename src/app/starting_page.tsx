import { Poppins_700Bold, useFonts } from '@expo-google-fonts/poppins';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import {
    ImageBackground,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const slideGap = 12;

const slides = [
    {
        id: 'discover',
        image: require('../../assets/images/Starting_page.jpg'),
        title: 'Find your next trail',
        description: 'Discover, track, and share the trails that define your adventure.',
    },
    {
        id: 'offline-maps',
        image: require('../../assets/images/Starting_Page1.webp'),
        title: 'Offline maps. Always ready.',
        description:
            'Download maps before you go. Explore without signal, then sync when you reconnect.',
    },
    {
        id: 'trail-hazards',
        image: require('../../assets/images/Starting_page2.jpg'),
        title: 'Spot hazards. Keep hikers safe.',
        description:
            'Report landslides, flooded paths, and dense fog to help protect other hikers.',
    },
    {
        id: 'emergency-sos',
        image: require('../../assets/images/Starting_page4.jpg'),
        title: 'SOS when it matters most.',
        description:
            'Share your GPS location with emergency contacts or local rescue with one tap.',
    },
] as const;

const StartingPage = () => {
    const [fontsLoaded] = useFonts({ Poppins_700Bold });
    const [activeSlide, setActiveSlide] = useState(0);
    const { height, width } = useWindowDimensions();
    const cardWidth = Math.min(width - 40, 420);
    const cardHeight = Math.min(height * 0.64, 560);
    const snapInterval = cardWidth + slideGap;

    if (!fontsLoaded) {
        return null;
    }

    return (
        <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
            <View style={styles.screen}>
                <View style={styles.header}>
                    <Text style={styles.wordmark}>
                        <Text style={styles.wordmarkForest}>LAN</Text>
                        <Text style={styles.wordmarkGreen}>DAS</Text>
                    </Text>
                </View>

                <ScrollView
                    accessibilityLabel="Landas feature slides"
                    bounces={false}
                    contentContainerStyle={styles.carouselContent}
                    decelerationRate="fast"
                    disableIntervalMomentum
                    horizontal
                    onMomentumScrollEnd={(event) => {
                        const nextSlide = Math.round(
                            event.nativeEvent.contentOffset.x / snapInterval,
                        );
                        setActiveSlide(Math.min(nextSlide, slides.length - 1));
                    }}
                    showsHorizontalScrollIndicator={false}
                    snapToAlignment="start"
                    snapToInterval={snapInterval}
                    style={{ height: cardHeight, flexGrow: 0 }}
                >
                    {slides.map((slide, index) => (
                        <ImageBackground
                            accessibilityLabel={slide.title}
                            imageStyle={styles.slideImage}
                            key={slide.id}
                            resizeMode="cover"
                            source={slide.image}
                            style={[
                                styles.slideCard,
                                { width: cardWidth, height: cardHeight },
                            ]}
                        >
                            <LinearGradient
                                colors={['rgba(0, 0, 0, 0.02)', 'rgba(0, 0, 0, 0.88)']}
                                locations={[0.35, 1]}
                                style={styles.slideGradient}
                            />
                            <View style={styles.slideContent}>
                                <Text style={styles.slideEyebrow}>LANDAS · TRAIL FEATURES</Text>
                                <View>
                                    <Text style={styles.slideTitle}>{slide.title}</Text>
                                    <Text style={styles.slideDescription}>
                                        {slide.description}
                                    </Text>
                                    <Text style={styles.slideCount}>
                                        {String(index + 1).padStart(2, '0')} /{' '}
                                        {String(slides.length).padStart(2, '0')}
                                    </Text>
                                </View>
                            </View>
                        </ImageBackground>
                    ))}
                </ScrollView>

                <View style={styles.footer}>
                    <View accessibilityRole="tablist" style={styles.pageIndicators}>
                        {slides.map((slide, index) => (
                            <View
                                accessibilityLabel={`Slide ${index + 1} of ${slides.length}`}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: activeSlide === index }}
                                key={slide.id}
                                style={[
                                    styles.pageIndicator,
                                    activeSlide === index && styles.activePageIndicator,
                                ]}
                            />
                        ))}
                    </View>
                    <View style={styles.actions}>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => router.push('/login_page')}
                            style={({ pressed }) => [
                                styles.actionButton,
                                styles.loginButton,
                                pressed && styles.buttonPressed,
                            ]}
                        >
                            <Text style={styles.loginButtonText}>Log in</Text>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => router.push('/login_page?mode=signup')}
                            style={({ pressed }) => [
                                styles.actionButton,
                                styles.signupButton,
                                pressed && styles.buttonPressed,
                            ]}
                        >
                            <Text style={styles.signupButtonText}>Sign up</Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </SafeAreaView>
    );
};

export default StartingPage;

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#000000',
    },
    screen: {
        flex: 1,
        paddingTop: 6,
        paddingBottom: 8,
        backgroundColor: '#000000',
    },
    header: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 12,
    },
    wordmark: {
        fontFamily: 'Poppins_700Bold',
        fontSize: 22,
        lineHeight: 30,
        letterSpacing: -0.5,
    },
    wordmarkForest: {
        color: '#FFFFFF',
    },
    wordmarkGreen: {
        color: '#02af0b',
    },
    carouselContent: {
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    slideCard: {
        justifyContent: 'flex-end',
        marginRight: slideGap,
        overflow: 'hidden',
        borderRadius: 24,
        backgroundColor: '#203C2A',
    },
    slideImage: {
        borderRadius: 24,
    },
    slideGradient: {
        ...StyleSheet.absoluteFill,
    },
    slideContent: {
        flex: 1,
        justifyContent: 'space-between',
        padding: 20,
    },
    slideEyebrow: {
        alignSelf: 'flex-start',
        overflow: 'hidden',
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 14,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        color: '#FFFFFF',
        fontSize: 9,
        lineHeight: 14,
        letterSpacing: 1.4,
        fontFamily: 'Poppins_700Bold',
    },
    slideTitle: {
        color: '#FFFFFF',
        fontSize: 27,
        lineHeight: 34,
        fontFamily: 'Poppins_700Bold',
    },
    slideDescription: {
        marginTop: 8,
        color: 'rgba(255, 255, 255, 0.94)',
        fontSize: 14,
        lineHeight: 21,
    },
    slideCount: {
        marginTop: 18,
        color: 'rgba(255, 255, 255, 0.85)',
        fontSize: 11,
        lineHeight: 16,
        letterSpacing: 1.8,
        fontFamily: 'Poppins_700Bold',
    },
    footer: {
        paddingHorizontal: 20,
        paddingTop: 14,
    },
    pageIndicators: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        columnGap: 7,
    },
    pageIndicator: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: 'rgba(255, 255, 255, 0.3)',
    },
    activePageIndicator: {
        width: 20,
        backgroundColor: '#02af0b',
    },
    actions: {
        flexDirection: 'row',
        columnGap: 10,
    },
    actionButton: {
        flex: 1,
        minHeight: 54,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 18,
    },
    loginButton: {
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.75)',
        backgroundColor: '#000000',
    },
    signupButton: {
        backgroundColor: '#02af0b',
    },
    loginButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        lineHeight: 21,
        fontFamily: 'Poppins_700Bold',
    },
    signupButtonText: {
        color: '#FFFFFF',
        fontSize: 15,
        lineHeight: 21,
        fontFamily: 'Poppins_700Bold',
    },
    buttonPressed: {
        opacity: 0.82,
    },
});
