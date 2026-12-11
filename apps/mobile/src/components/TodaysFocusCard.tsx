import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useState } from 'react';
import { Card } from './Card';
import { CardHeader } from './CardHeader';
import { colors, fonts, typography } from '@/constants/theme';

type TodaysFocusCardProps = {
    focus: string | null;
    onSave: (focus: string) => Promise<void>;
};

export function TodaysFocusCard({ focus, onSave }: TodaysFocusCardProps) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function startEditing() {
        setDraft(focus ?? '');
        setError(null);
        setEditing(true);
    }

    async function handleSave() {
        setSaving(true);
        setError(null);
        try {
            await onSave(draft.trim());
            setEditing(false);
        } catch {
            setError("Couldn't save your focus. Please try again.");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Card>
            <CardHeader
                title="Today's Focus"
                action={
                    editing
                        ? undefined
                        : { onPress: startEditing, icon: 'edit-2', accessibilityLabel: "Edit today's focus" }
                }
            />
            {editing ? (
                <View style={styles.editor}>
                    <TextInput
                        style={styles.input}
                        value={draft}
                        onChangeText={setDraft}
                        placeholder="What matters most today?"
                        placeholderTextColor={colors.typographyInactive}
                        multiline
                        autoFocus
                    />
                    {error && <Text style={styles.error}>{error}</Text>}
                    <View style={styles.actions}>
                        <TouchableOpacity onPress={() => setEditing(false)} disabled={saving}>
                            <Text style={styles.cancelText}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={saving}>
                            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save'}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : focus ? (
                <Text style={styles.body}>{focus}</Text>
            ) : (
                <TouchableOpacity onPress={startEditing}>
                    <Text style={[styles.body, styles.placeholder]}>Tap to set a focus for today.</Text>
                </TouchableOpacity>
            )}
        </Card>
    );
}

const styles = StyleSheet.create({
    body: {
        ...typography.cardBody,
    },
    placeholder: {
        color: colors.typographyInactive,
    },
    editor: {
        gap: 16,
    },
    input: {
        ...typography.cardBody,
        backgroundColor: colors.textInputShade,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        minHeight: 96,
        textAlignVertical: 'top',
    },
    error: {
        ...typography.cardBody,
        fontSize: 14,
        color: colors.formHeaders,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 24,
    },
    cancelText: {
        fontFamily: fonts.sansSemiBold,
        fontSize: 16,
        color: colors.formHeaders,
    },
    saveButton: {
        backgroundColor: colors.primary,
        borderRadius: 16,
        paddingVertical: 10,
        paddingHorizontal: 24,
    },
    saveText: {
        fontFamily: fonts.sansSemiBold,
        fontSize: 16,
        color: colors.surfaceLowest,
    },
});
