import { Tabs } from 'expo-router';
import { AppHeader } from '@/components/AppHeader';

export default function TabLayout() {
    return (
        <Tabs screenOptions={{ header: () => <AppHeader /> }}>
            <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
            <Tabs.Screen name="week" options={{ title: 'Week' }} />
            <Tabs.Screen name="habits" options={{ title: 'Habits' }} />
            <Tabs.Screen name="recap" options={{ title: 'Recap' }} />
        </Tabs>
    );
}