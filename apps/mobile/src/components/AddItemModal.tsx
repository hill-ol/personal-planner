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
import { SegmentedControl } from './SegmentedControl';
import { DatePicker } from './DatePicker';
import { colors, fonts, typography } from '@/constants/theme';
import { TimePicker, TimeValue } from "@/components/TimePicker";
import { InviteePicker } from "@/components/InviteePicker";
import { CategoryDropdown } from './CategoryDropdown';
import { CourseDropdown } from './CourseDropdown';
import { RecurrencePicker } from './RecurrencePicker';
import type { ItemType, Weekday } from '@/generated/schema-types';
import {
    ASSIGNMENT_TYPES,
    DEADLINE_CATEGORIES,
    ITEM_NAME_PLACEHOLDERS,
    ITEM_TYPE_TABS,
    ITEM_TYPE_LABELS,
    itemTypeLabel,
} from '@/constants/itemOptions';
import { AddItemFooter } from '@/components/AddItemFooter';
import { AddCourseModal } from './AddCourseModal';
import { useMutation } from '@apollo/client/react';
import { CreateItemDocument } from '@/generated/graphql';
import type { CreateItemInput } from '@/generated/schema-types';
import { toRecurrenceInput } from './RecurrencePicker';
import { combineDateAndTime, toIsoDate } from '@/lib/datetime';
import { EventEndPicker, INITIAL_EVENT_END, toEventEndDate, type EventEnd } from './EventEndPicker';

type ItemTypeTab = ItemType;

const INITIAL_TIME: TimeValue = { hour: 8, minute: 30, period: 'AM' };

type AddItemModalProps = {
    visible: boolean;
    onClose: () => void;
    onSubmitSuccess: () => void;
    initialType?: ItemTypeTab;
};

export function AddItemModal({ visible, onClose, onSubmitSuccess, initialType = 'TASK' }: AddItemModalProps) {
    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <AddItemForm onClose={onClose} onSubmitSuccess={onSubmitSuccess} initialType={initialType} />
        </Modal>
    );
}

type AddItemFormProps = Omit<AddItemModalProps, 'visible' | 'initialType'> & {
    initialType: ItemTypeTab;
};

// Modal unmounts its children while hidden, so this form starts fresh on every open.
function AddItemForm({ onClose, onSubmitSuccess, initialType }: AddItemFormProps) {
    const [type, setType] = useState<ItemTypeTab>(initialType);
    const [name, setName] = useState('');
    const [date, setDate] = useState<string | null>(null);
    const [hasTime, setHasTime] = useState(true);
    const [time, setTime] = useState<TimeValue>(INITIAL_TIME);
    const [inviteeIds, setInviteeIds] = useState<string[]>([]);
    const [eventEnd, setEventEnd] = useState<EventEnd>(INITIAL_EVENT_END);
    const [category, setCategory] = useState<string | null>(null);
    const [courseId, setCourseId] = useState<string | null>(null);
    // Empty means does not recur
    const [recurrenceDays, setRecurrenceDays] = useState<Weekday[]>([]);
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [addCourseVisible, setAddCourseVisible] = useState(false);
    const [createItem, { loading: submitting }] = useMutation(CreateItemDocument);

    function handleTypeChange(nextType: ItemTypeTab) {
        setType(nextType);
        setCategory(null);
    }

    async function handleSubmit() {
        if (!name.trim()) {
            setSubmitError('Give it a name first.');
            return;
        }

        const startDate = toIsoDate(date);
        const base = {
            name: name.trim(),
            startDate,
            time: hasTime ? combineDateAndTime(startDate, time) : null,
            status: 'PENDING' as const,
            type,
            recurrence: toRecurrenceInput(recurrenceDays),
        };

        let input: CreateItemInput;

        if (type === 'DEADLINE') {
            // Looking the id up in the typed option list both validates it and
            // narrows it to DeadlineCategory, so an AssignmentType value could
            // never reach the server as a category.
            const selected = DEADLINE_CATEGORIES.find((option) => option.id === category);
            if (!selected) {
                setSubmitError('Pick a category.');
                return;
            }
            input = { ...base, deadlineDetails: { category: selected.id } };
        } else if (type === 'ASSIGNMENT') {
            const selected = ASSIGNMENT_TYPES.find((option) => option.id === category);
            if (!selected) {
                setSubmitError('Pick a category.');
                return;
            }
            input = { ...base, assignmentDetails: { assignmentType: selected.id, courseId } };
        } else if (type === 'SOCIAL_EVENT') {
            const endDate = toEventEndDate(eventEnd, startDate);
            if (new Date(endDate) < new Date(base.time ?? startDate)) {
                setSubmitError('The event has to end after it starts.');
                return;
            }
            input = { ...base, socialEventDetails: { endDate, inviteeIds } };
        } else {
            input = base;
        }

        setSubmitError(null);
        try {
            await createItem({ variables: { input } });
            onSubmitSuccess();
            onClose();
        } catch {
            setSubmitError("Couldn't save that. Please try again.");
        }
    }

    return (
        <>
            {/* iOS needs an explicit behavior; on Android the view's presence
                is enough, per Expo's keyboard-handling guide. */}
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                {/* Sheet grabber. Decorative -- RN's pageSheet has no built-in
                    handle, and on Android the modal is full-screen. */}
                <View style={styles.grabber} />
                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.titleRow}>
                        <Text style={styles.title}>{`New ${itemTypeLabel(type)}`}</Text>
                        <TouchableOpacity
                            onPress={onClose}
                            hitSlop={12}
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                        >
                            <Feather name="x" size={28} color={colors.typographyHeading} />
                        </TouchableOpacity>
                    </View>
                    <SegmentedControl
                        value={type}
                        onChange={handleTypeChange}
                        options={ITEM_TYPE_TABS}
                    />
                    <TextInput
                        style={styles.nameInput}
                        placeholder={ITEM_NAME_PLACEHOLDERS[type]}
                        placeholderTextColor={colors.typographyInactive}
                        value={name}
                        onChangeText={setName}
                    />
                    <DatePicker value={date} onChange={setDate} />
                    <TimePicker hasTime={hasTime} onToggle={setHasTime} value={time} onChange={setTime} />
                    {type === 'SOCIAL_EVENT' && <EventEndPicker value={eventEnd} onChange={setEventEnd} /> }
                    <RecurrencePicker value={recurrenceDays} onChange={setRecurrenceDays} />
                    {type === 'SOCIAL_EVENT' && (
                        <InviteePicker selectedIds={inviteeIds} onChange={setInviteeIds} />
                    )}
                    {(type === 'DEADLINE' || type === 'ASSIGNMENT') && (
                        <CategoryDropdown
                            options={type === 'DEADLINE' ? DEADLINE_CATEGORIES : ASSIGNMENT_TYPES}
                            selectedId={category}
                            onSelect={setCategory}
                        />
                    )}
                    {type === 'ASSIGNMENT' && (
                        <CourseDropdown
                            selectedId={courseId}
                            onSelect={setCourseId}
                            onAddNew={() => setAddCourseVisible(true)}
                        />
                    )}
                    {submitError && <Text style={styles.submitError}>{submitError}</Text>}
                    <AddItemFooter
                        typeLabel={ITEM_TYPE_LABELS[type]}
                        onCancel={onClose}
                        onSubmit={handleSubmit}
                        submitting={submitting}
                    />
                </ScrollView>
            </KeyboardAvoidingView>
            <AddCourseModal
                visible={addCourseVisible}
                onClose={() => setAddCourseVisible(false)}
                onSubmitSuccess={setCourseId}
            />
        </>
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
    submitError: {
        ...typography.cardBody,
        fontSize: 14,
        color: colors.formHeaders,
        backgroundColor: colors.textInputShade,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        // Top only -- the content container's `gap: 24` already spaces the
        // title from the segmented control below it.
        paddingTop: 24,
    },
    title: {
        fontFamily: fonts.serif,
        fontSize: 24,
        lineHeight: 30,
        // Android pads Text using font metrics; without this the serif's
        // generous line box reads as extra space under the title.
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
});