import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fonts, typography } from '@/constants/theme';

type AddItemFooterProps = {
    typeLabel: string;
    onCancel: () => void;
    onSubmit: () => void;
    submitting: boolean;
};

export function AddItemFooter({ typeLabel, onCancel, onSubmit, submitting }: AddItemFooterProps) {
    return (
        <View style={styles.row}>
            <TouchableOpacity onPress={onCancel}>
                <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.submitButton} onPress={onSubmit} disabled={submitting}>
                <Feather name="check-circle" size={18} color={colors.surfaceLowest} />
                <Text style={styles.submitText}>{submitting ? 'Adding...' : `Add ${typeLabel}`}</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 16,
    },
    cancelText: {
        fontFamily: fonts.sansSemiBold,
        fontSize: 16,
        color: colors.formHeaders,
    },
    submitButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 24,
        backgroundColor: colors.primary,
        borderRadius: 16,
        paddingVertical: 10,
        paddingHorizontal: 24,
    },
    submitText: {
        fontFamily: fonts.sansSemiBold,
        fontSize: 16,
        color: colors.surfaceLowest,
    },
});