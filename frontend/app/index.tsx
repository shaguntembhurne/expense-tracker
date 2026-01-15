import { View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const token = await AsyncStorage.getItem('authToken');
        if (token) {
          router.replace('/(tabs)');
        } else {
          router.replace('/auth');
        }
      } catch (e) {
        // Fallback to auth if storage fails
        router.replace('/auth');
      }
    };
    
    checkAuth();
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#020617' }}>
      <ActivityIndicator size="large" color="#10B981" />
    </View>
  );
}
