import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, typography } from '@/constants/theme';
import { deadlineCategoryLabel } from '@/constants/itemOptions';
import type { DeadlineCategory } from '@/generated/schema-types';

type DeadlineItemProps = {
    name: string;
    category: DeadlineCategory;
    onLongPress: () => void;
};

export function DeadlineItem({ name, category, onLongPress }: DeadlineItemProps) {
    return (
        <TouchableOpacity
            style={styles.row}
            onLongPress={onLongPress}
            activeOpacity={0.6}
            accessibilityHint="Long press to delete"
        >
            <Text style={styles.text}>{name}</Text>
            <View style={styles.badge}>
                <Text style={styles.badgeText}>{deadlineCategoryLabel(category)}</Text>
            </View>
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    text: {
        ...typography.cardBody,
        flex: 1,
    },
    badge: {
        backgroundColor: colors.textInputShade,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    badgeText: {
        fontFamily: typography.cardBody.fontFamily,
        fontSize: 12,
        letterSpacing: 0.4,
        color: colors.formHeaders,
    },
});
