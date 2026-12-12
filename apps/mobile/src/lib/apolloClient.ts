import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 4001;

function devServerHost(): string | undefined {
    if (Platform.OS === 'web') {
        return typeof window === 'undefined' ? undefined : window.location.hostname;
    }
    return Constants.expoConfig?.hostUri?.split(':')[0];
}

function apiUrl(): string | undefined {
    const host = __DEV__ ? devServerHost() : undefined;
    return host ? `http://${host}:${API_PORT}/` : process.env.EXPO_PUBLIC_API_URL;
}

const httpLink = new HttpLink({
    uri: apiUrl(),
    headers: {
        Authorization: `Bearer ${process.env.EXPO_PUBLIC_API_KEY}`,
    },
});

export const apolloClient = new ApolloClient({
    link: httpLink,
    cache: new InMemoryCache(),
});
