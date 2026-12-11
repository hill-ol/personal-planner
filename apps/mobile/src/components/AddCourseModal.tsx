import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    TextInput,
    StyleSheet,
    Modal,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { CreateCourseDocument } from '@/generated/graphql';
import type { Weekday } from '@/generated/schema-types';
import { colors, fonts, typography } from '@/constants/theme';
import { COURSE_ICONS } from '@/constants/itemOptions';
import { RecurrencePicker, toRecurrenceInput } from './RecurrencePicker';
import { TimePicker, type TimeValue } from './TimePicker';
import { AddItemFooter } from './AddItemFooter';
import { combineDateAndTime, toIsoDate } from '@/lib/datetime';

const INITIAL_TIME: TimeValue = { hour: 9, minute: 0, period: 'AM' };

type AddCourseModalProps = {
    visible: boolean;
    onClose: () => void;
    onSubmitSuccess?: (courseId: string) => void;
};

export function AddCourseModal({ visible, onClose, onSubmitSuccess }: AddCourseModalProps) {
    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <AddCourseForm onClose={onClose} onSubmitSuccess={onSubmitSuccess} />
        </Modal>
    );
}

function AddCourseForm({ onClose, onSubmitSuccess }: Omit<AddCourseModalProps, 'visible'>) {
    const [name, setName] = useState('');
    const [icon, setIcon] = useState<(typeof COURSE_ICONS)[number]>(COURSE_ICONS[0]);
    const [days, setDays] = useState<Weekday[]>([]);
    const [hasTime, setHasTime] = useState(true);
    const [time, setTime] = useState<TimeValue>(INITIAL_TIME);
    const [instructor, setInstructor] = useState('');
    const [location, setLocation] = useState('');
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [createCourse, { loading: submitting }] = useMutation(CreateCourseDocument, {
        refetchQueries: ['Courses', 'DashboardData'],
    });

    async function handleSubmit() {
        if (!name.trim()) {
            setSubmitError('Give the course a name first.');
            return;
        }
        const recurrence = toRecurrenceInput(days);
        if (!recurrence) {
            setSubmitError('Pick the days this course meets.');
            return;
        }

        setSubmitError(null);
        try {
            const result = await createCourse({
                variables: {
                    input: {
                        name: name.trim(),
                        icon,
                        instructor: instructor.trim() || null,
                        location: location.trim() || null,
                        recurrence: {
                            ...recurrence,
                            time: hasTime ? combineDateAndTime(toIsoDate(null), time) : null,
                        },
                    },
                },
            });
            if (result.data) onSubmitSuccess?.(result.data.createCourse.id);
            onClose();
        } catch {
            setSubmitError("Couldn't save that course. Please try again.");
        }
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <View style={styles.grabber} />
            <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
            >
                <View style={styles.titleRow}>
                    <Text style={styles.title}>New Course</Text>
                    <TouchableOpacity
                        onPress={onClose}
                        hitSlop={12}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                    >
                        <Feather name="x" size={28} color={colors.typographyHeading} />
                    </TouchableOpacity>
                </View>
                <TextInput
                    style={styles.nameInput}
                    placeholder="Course name"
                    placeholderTextColor={colors.typographyInactive}
                    value={name}
                    onChangeText={setName}
                />
                <View style={styles.field}>
                    <Text style={styles.label}>ICON</Text>
                    <View style={styles.iconGrid}>
                        {COURSE_ICONS.map((option) => {
                            const selected = option === icon;
                            return (
                                <TouchableOpacity
                                    key={option}
                                    style={[styles.iconOption, selected && styles.iconOptionSelected]}
                                    onPress={() => setIcon(option)}
                                    accessibilityRole="button"
                                    accessibilityLabel={option}
                                    accessibilityState={{ selected }}
                                >
                                    <Feather
                                        name={option}
                                        size={20}
                                        color={selected ? colors.surfaceLowest : colors.primary}
                                    />
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
                <RecurrencePicker label="MEETS ON" value={days} onChange={setDays} />
                <TimePicker
                    label="CLASS TIME"
                    hasTime={hasTime}
                    onToggle={setHasTime}
                    value={time}
                    onChange={setTime}
                />
                <View style={styles.field}>
                    <Text style={styles.label}>INSTRUCTOR</Text>
                    <TextInput
                        style={styles.textInput}
                        placeholder="Optional"
                        placeholderTextColor={colors.typographyInactive}
                        value={instructor}
                        onChangeText={setInstructor}
                    />
                </View>
                <View style={styles.field}>
                    <Text style={styles.label}>LOCATION</Text>
                    <TextInput
                        style={styles.textInput}
                        placeholder="Optional"
                        placeholderTextColor={colors.typographyInactive}
                        value={location}
                        onChangeText={setLocation}
                    />
                </View>
                {submitError && <Text style={styles.submitError}>{submitError}</Text>}
                <AddItemFooter
                    typeLabel="Course"
                    onCancel={onClose}
                    onSubmit={handleSubmit}
                    submitting={submitting}
                />
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.surfaceLowest,
    },
    scroll: {
        flex: 1,
    },
    content: {
        flexGrow: 1,
        padding: 16,
        gap: 24,
        paddingBottom: 48,
    },
    grabber: {
        alignSelf: 'center',
        width: 44,
        height: 5,
        borderRadius: 999,
        backgroundColor: colors.surfaceBorder,
        marginTop: 20,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 24,
    },
    title: {
        fontFamily: fonts.serif,
        fontSize: 24,
        lineHeight: 30,
        includeFontPadding: false,
        color: colors.typographyHeading,
    },
    nameInput: {
        ...typography.cardBody,
        fontSize: 20,
        borderBottomWidth: 1,
        borderBottomColor: colors.typographyInactive,
        paddingVertical: 14,
    },
    field: {
        gap: 8,
    },
    label: {
        ...typography.fieldLabel,
    },
    iconGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    iconOption: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceBackground,
        borderWidth: 1,
        borderColor: colors.surfaceBorder,
    },
    iconOptionSelected: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    textInput: {
        ...typography.cardBody,
        backgroundColor: colors.textInputShade,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    submitError: {
        ...typography.cardBody,
        fontSize: 14,
        color: colors.formHeaders,
        backgroundColor: colors.textInputShade,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
});
