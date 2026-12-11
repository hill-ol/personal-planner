import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '@/constants/theme';

export function AppHeader() {
    const { top } = useSafeAreaInsets();

    return (
        <View style={[styles.container, { paddingTop: top }]}>
            <View style={styles.bar}>
                <Text style={styles.title}>Planner</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: colors.surfaceBackground,
    },
    bar: {
        height: 64,
        paddingHorizontal: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontFamily: fonts.serif,
        fontSize: 36,
        lineHeight: 44,
        includeFontPadding: false,
        color: colors.primary,
    },
});