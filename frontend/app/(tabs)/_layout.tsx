import React from 'react';
import { Tabs } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { View, StyleSheet, Platform } from 'react-native';
import { COLORS, SHADOWS } from '../../constants/theme';

export default function TabLayout() {
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,
                tabBarActiveTintColor: COLORS.background,
                tabBarInactiveTintColor: COLORS.textSecondary,
                tabBarStyle: {
                    position: 'absolute',
                    bottom: 0,
                    borderTopWidth: 0,
                    backgroundColor: '#ffffff',
                    height: Platform.OS === 'ios' ? 85 : 70,
                    paddingTop: 16,
                    elevation: 0,
                    // ...SHADOWS.large, // Add shadow for floating feel capability if we wanted, but keeping flush
                },
            }}
        >
            {/* 1. HOME TAB */}
            <Tabs.Screen
                name="index"
                options={{
                    tabBarIcon: ({ focused }) => (
                        <TabIcon
                            focused={focused}
                            iconName="home"
                        />
                    ),
                }}
            />

            {/* 2. GOALS TAB (Hidden) */}
            <Tabs.Screen
                name="goals/index"
                options={{
                    href: null,
                }}
            />

            {/* 3. INSIGHTS (Hidden from Tab Bar) */}
            <Tabs.Screen
                name="insights/index"
                options={{
                    href: null, // Hides from tab bar
                }}
            />


        </Tabs>
    );
}

const TabIcon = ({ focused, iconName }: { focused: boolean; iconName: keyof typeof Feather.glyphMap }) => {
    return (
        <View style={styles.iconContainer}>
            <Feather
                name={iconName}
                size={26}
                color={focused ? '#000000' : COLORS.textSecondary}
                style={{ opacity: focused ? 1 : 0.6 }}
            />
            {focused && <View style={styles.activeDot} />}
        </View>
    );
};

const styles = StyleSheet.create({
    iconContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        height: 40,
        width: 40,
    },
    activeDot: {
        position: 'absolute',
        bottom: -8,
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#000000',
    },
});
