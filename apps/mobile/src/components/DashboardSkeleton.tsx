import { Animated, ScrollView, StyleSheet, View, type DimensionValue } from 'react-native';
import { useEffect, useState } from 'react';
import { Card } from './Card';
import { colors } from '@/constants/theme';

type BoneProps = {
    opacity: Animated.Value;
    width: DimensionValue;
    height: number;
    radius?: number;
};

function Bone({ opacity, width, height, radius = 6 }: BoneProps) {
    return <Animated.View style={[styles.bone, { opacity, width, height, borderRadius: radius }]} />;
}

function CardTitle({ opacity, width }: { opacity: Animated.Value; width: DimensionValue }) {
    return (
        <View style={styles.titleRow}>
            <Bone opacity={opacity} width={width} height={24} />
            <Bone opacity={opacity} width={18} height={18} radius={4} />
        </View>
    );
}

function ListRows({ opacity, widths }: { opacity: Animated.Value; widths: DimensionValue[] }) {
    return (
        <View style={styles.list}>
            {widths.map((width, index) => (
                <View key={index} style={styles.row}>
                    <Bone opacity={opacity} width={22} height={22} radius={6} />
                    <Bone opacity={opacity} width={width} height={14} />
                </View>
            ))}
        </View>
    );
}

export function DashboardSkeleton() {
    const [opacity] = useState(() => new Animated.Value(0.5));

    useEffect(() => {
        const pulse = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
                Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
            ]),
        );
        pulse.start();
        return () => pulse.stop();
    }, [opacity]);

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.content}
            scrollEnabled={false}
            accessible
            accessibilityLabel="Loading dashboard"
            accessibilityRole="progressbar"
        >
            <Card>
                <CardTitle opacity={opacity} width="55%" />
                <View style={styles.lines}>
                    <Bone opacity={opacity} width="100%" height={14} />
                    <Bone opacity={opacity} width="92%" height={14} />
                    <Bone opacity={opacity} width="60%" height={14} />
                </View>
            </Card>
            <Card>
                <CardTitle opacity={opacity} width="30%" />
                <ListRows opacity={opacity} widths={['70%', '55%', '65%']} />
            </Card>
            <Card>
                <CardTitle opacity={opacity} width="38%" />
                <ListRows opacity={opacity} widths={['50%', '60%']} />
            </Card>
            <Card>
                <CardTitle opacity={opacity} width="42%" />
                <ListRows opacity={opacity} widths={['65%', '45%']} />
            </Card>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: colors.surfaceLowest,
    },
    content: {
        paddingVertical: 32,
        paddingHorizontal: 16,
        gap: 24,
    },
    bone: {
        backgroundColor: colors.surfaceBorder,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    lines: {
        gap: 10,
    },
    list: {
        gap: 20,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
});
