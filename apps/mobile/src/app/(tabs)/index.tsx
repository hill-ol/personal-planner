import { Alert, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { useMutation, useQuery} from '@apollo/client/react';
import {
    DashboardDataDocument,
    DeleteCourseDocument,
    DeleteItemDocument,
    SetDayFocusDocument,
    UpdateItemStatusDocument,
} from '@/generated/graphql';
import type { ItemType } from '@/generated/schema-types';
import { TodaysFocusCard } from '@/components/TodaysFocusCard';
import { TasksCard } from '@/components/TasksCard';
import { CoursesCard } from '@/components/CoursesCard';
import { DeadlinesCard } from '@/components/DeadlinesCard';
import { colors, typography } from '@/constants/theme';
import { AddItemModal } from "@/components/AddItemModal";
import { AddCourseModal } from '@/components/AddCourseModal';
import { DashboardSkeleton } from '@/components/DashboardSkeleton';
import { toIsoDate } from '@/lib/datetime';

export default function Dashboard() {
    const [today] = useState(() => toIsoDate(null));
    const { data, loading, error, refetch } = useQuery(DashboardDataDocument, { variables: { today } });
    const [updateItemStatus] = useMutation(UpdateItemStatusDocument);
    const [deleteItem] = useMutation(DeleteItemDocument);
    const [deleteCourse] = useMutation(DeleteCourseDocument);
    const [setDayFocus] = useMutation(SetDayFocusDocument, {
        refetchQueries: ['DashboardData'],
        awaitRefetchQueries: true,
    });
    const [addItemVisible, setAddItemVisible] = useState(false);
    const [addItemType, setAddItemType] = useState<ItemType>('TASK');
    const [addCourseVisible, setAddCourseVisible] = useState(false);
    const [toggleError, setToggleError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    async function handleRefresh() {
        setRefreshing(true);
        try {
            await refetch();
            setToggleError(null);
        } catch {
            setToggleError("Couldn't refresh. Pull to try again.");
        } finally {
            setRefreshing(false);
        }
    }

    if (!data) {
        if (loading) return <DashboardSkeleton />;
        if (error) return <Text>Something went wrong: {error.message}</Text>;
        return <Text>No data available.</Text>;
    }

    const tasks = data.items
        .filter((item) => item.__typename === 'Task')
        .map((item) => ({ id: item.id, name: item.name, isDone: item.status === 'DONE' }));

    const deadlines = data.items.filter((item) => item.__typename === 'Deadline');

    async function handleToggleTask(id: string) {
        const task = tasks.find((t) => t.id === id);
        if (!task) return;

        const status = task.isDone ? 'PENDING' : 'DONE';
        setToggleError(null);
        try {
            await updateItemStatus({
                variables: { id, status },
                optimisticResponse: { updateItemStatus: { __typename: 'Task', id, status } },
            });
        } catch {
            setToggleError("Couldn't update that task. Pull to retry.");
        }
    }

    function showDeleteFailed(what: string) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Alert.alert(`Couldn't delete ${what}`, 'Check your connection and try again.');
    }

    function confirmDeleteItem(id: string) {
        const item = data?.items.find((i) => i.id === id);
        if (!item) return;

        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Alert.alert(`Delete "${item.name}"?`, "This can't be undone.", [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteItem({
                            variables: { id },
                            optimisticResponse: { deleteItem: true },
                            update: (cache) => {
                                cache.evict({ id: cache.identify({ __typename: item.__typename, id }) });
                                cache.gc();
                            },
                        });
                    } catch {
                        showDeleteFailed(`"${item.name}"`);
                    }
                },
            },
        ]);
    }

    function confirmDeleteCourse(id: string) {
        const course = data?.courses.find((c) => c.id === id);
        if (!course) return;

        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Alert.alert(`Delete "${course.name}"?`, "Work linked to this course will be kept. This can't be undone.", [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await deleteCourse({
                            variables: { id },
                            optimisticResponse: { deleteCourse: true },
                            update: (cache) => {
                                cache.evict({ id: cache.identify({ __typename: 'Course', id }) });
                                cache.gc();
                            },
                        });
                    } catch {
                        showDeleteFailed(`"${course.name}"`);
                    }
                },
            },
        ]);
    }

    function openAddItem(type: ItemType) {
        setAddItemType(type);
        setAddItemVisible(true);
    }

    async function handleSaveFocus(focus: string) {
        await setDayFocus({ variables: { date: today, focus } });
    }

    return (
        <ScrollView
            style={styles.screen}
            contentContainerStyle={styles.content}
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                />
            }
        >
            <AddItemModal
                visible={addItemVisible}
                initialType={addItemType}
                onClose={() => setAddItemVisible(false)}
                onSubmitSuccess={refetch}
            />
            <AddCourseModal visible={addCourseVisible} onClose={() => setAddCourseVisible(false)} />
            {toggleError && <Text style={styles.errorBanner}>{toggleError}</Text>}
            <TodaysFocusCard focus={data.dayEntry?.focus || null} onSave={handleSaveFocus} />
            <TasksCard
                tasks={tasks}
                onToggleTask={handleToggleTask}
                onDeleteTask={confirmDeleteItem}
                onAdd={() => openAddItem('TASK')}
            />
            <CoursesCard
                courses={data.courses}
                onDeleteCourse={confirmDeleteCourse}
                onAdd={() => setAddCourseVisible(true)}
            />
            <DeadlinesCard
                deadlines={deadlines}
                onDeleteDeadline={confirmDeleteItem}
                onAdd={() => openAddItem('DEADLINE')}
            />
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
    errorBanner: {
        ...typography.cardBody,
        fontSize: 14,
        color: colors.formHeaders,
        backgroundColor: colors.textInputShade,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
});