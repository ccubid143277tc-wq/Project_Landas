import { router, usePathname } from 'expo-router';
import {
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';

const TABS = [
    {
        label: 'Home',
        href: '/homepage',
        icon: require('../../assets/images/tabIcons/icons8-home-24.png'),
    },
    {
        label: 'Map',
        href: '/mappage',
        icon: require('../../assets/images/tabIcons/icons8-location-50.png'),
    },
    {
        label: 'Hike',
        href: '/hike_session',
        icon: require('../../assets/images/tabIcons/icons8-trail-50.png'),
    },
    {
        label: 'Profile',
        href: '/profilepage',
        icon: require('../../assets/images/tabIcons/icons8-user-96.png'),
    },
    {
        label: 'Settings',
        href: '/settings_page',
        symbol: '⚙',
    },
] as const;

const NAVIGABLE_PATHS = new Set(TABS.map(({ href }) => href));

const AppTabBar = () => {
    const pathname = usePathname();
    const { colors } = useTheme();

    if (!NAVIGABLE_PATHS.has(pathname as (typeof TABS)[number]['href'])) {
        return null;
    }

    return (
        <SafeAreaView edges={['bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
            <View style={styles.bar}>
                {TABS.map((tab) => {
                    const selected = pathname === tab.href;
                    return (
                        <Pressable
                            accessibilityLabel={`Go to ${tab.label}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            key={tab.label}
                            onPress={() => router.navigate(tab.href)}
                            style={({ pressed }) => [
                                styles.tab,
                                selected && styles.selectedTab,
                                pressed && styles.pressedTab,
                            ]}
                        >
                            <View style={styles.iconWrap}>
                                {'icon' in tab ? (
                                    <Image
                                        accessibilityElementsHidden
                                        source={tab.icon}
                                        style={styles.icon}
                                    />
                                ) : (
                                    <Text accessibilityElementsHidden style={styles.symbol}>{tab.symbol}</Text>
                                )}
                            </View>
                            <Text numberOfLines={1} style={styles.label}>{tab.label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    safeArea: {
        flexShrink: 0,
    },
    bar: {
        minHeight: 72,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginHorizontal: 16,
        marginTop: 8,
        marginBottom: 8,
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: '#25472B',
        borderRadius: 25,
        backgroundColor: '#173B22',
        shadowColor: '#102014',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.18,
        shadowRadius: 12,
        elevation: 8,
    },
    tab: {
        flex: 1,
        minWidth: 0,
        minHeight: 56,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        paddingHorizontal: 2,
        paddingVertical: 5,
        borderRadius: 17,
    },
    selectedTab: {
        backgroundColor: '#2A5633',
    },
    pressedTab: {
        opacity: 0.75,
    },
    iconWrap: {
        width: 24,
        height: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: {
        width: 20,
        height: 20,
        resizeMode: 'contain',
        tintColor: '#D8F7A4',
    },
    symbol: {
        color: '#D8F7A4',
        fontSize: 20,
        lineHeight: 24,
    },
    label: {
        color: '#D8E4D4',
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 0.1,
        textAlign: 'center',
    },
});

export default AppTabBar;
