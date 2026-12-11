import { View, Text, Switch, StyleSheet } from 'react-native';
import { DatePicker } from './DatePicker';
import { TimePicker, type TimeValue } from './TimePicker';
import { colors, typography } from '@/constants/theme';
import { combineDateAndTime, toIsoDate } from '@/lib/datetime';

export type EventEnd = {
    differentDay: boolean;
    date: string | null;
    hasTime: boolean;
    time: TimeValue;
};

export const INITIAL_EVENT_END: EventEnd = {
    differentDay: false,
    date: null,
    hasTime: true,
    time: { hour: 9, minute: 30, period: 'AM' },
};

const END_OF_DAY: TimeValue = { hour: 11, minute: 59, period: 'PM' };

export function toEventEndDate(end: EventEnd, startDate: string): string {
    const day = end.differentDay && end.date ? toIsoDate(end.date) : startDate;
    return combineDateAndTime(day, end.hasTime ? end.time : END_OF_DAY);
}

type EventEndPickerProps = {
    value: EventEnd;
    onChange: (value: EventEnd) => void;
};

export function EventEndPicker({ value, onChange }: EventEndPickerProps) {
    return (
        <View style={styles.container}>
            <TimePicker
                label="END TIME"
                hasTime={value.hasTime}
                onToggle={(hasTime) => onChange({ ...value, hasTime })}
                value={value.time}
                onChange={(time) => onChange({ ...value, time })}
            />
            <View style={styles.header}>
                <Text style={styles.label}>ENDS ON A DIFFERENT DAY</Text>
                <Switch
                    value={value.differentDay}
                    onValueChange={(differentDay) => onChange({ ...value, differentDay })}
                    trackColor={{ true: colors.primary }}
                />
            </View>
            {value.differentDay && (
                <DatePicker value={value.date} onChange={(date) => onChange({ ...value, date })} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        gap: 24,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    label: {
        ...typography.fieldLabel,
    },
});