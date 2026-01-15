import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  FlatList,
  Dimensions,
  Modal,
  TextInput,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  SafeAreaView,
  Alert
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, SPACING, FONTS, SIZES, SHADOWS } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - SPACING.l * 2 - SPACING.m) / 2; // Grid Layout

interface Goal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  icon: keyof typeof Feather.glyphMap;
  color: string;
  deadline?: string;
}

const GOAL_ICONS: { icon: keyof typeof Feather.glyphMap; color: string }[] = [
  { icon: 'home', color: '#6366f1' },    // Indigo
  { icon: 'monitor', color: '#3b82f6' }, // Blue
  { icon: 'smartphone', color: '#06b6d4' }, // Cyan
  { icon: 'truck', color: '#10b981' },     // Emerald
  { icon: 'gift', color: '#ec4899' },    // Pink
  { icon: 'coffee', color: '#f59e0b' },  // Amber
  { icon: 'globe', color: '#8b5cf6' },   // Violet
  { icon: 'heart', color: '#ef4444' },   // Red
];

// Initial Dummy Data
const INITIAL_GOALS: Goal[] = [];

export default function GoalsScreen() {
  const [goals, setGoals] = useState<Goal[]>(INITIAL_GOALS);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('');
  const [current, setCurrent] = useState('');
  const [selectedIconIdx, setSelectedIconIdx] = useState(0);

  const openAddModal = () => {
    setEditingId(null);
    resetForm();
    setModalVisible(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingId(goal.id);
    setTitle(goal.title);
    setTarget(goal.targetAmount.toString());
    setCurrent(goal.currentAmount.toString());
    const iconIdx = GOAL_ICONS.findIndex(i => i.icon === goal.icon);
    setSelectedIconIdx(iconIdx >= 0 ? iconIdx : 0);
    setModalVisible(true);
  };

  const resetForm = () => {
    setTitle('');
    setTarget('');
    setCurrent('');
    setSelectedIconIdx(0);
  };

  const handleSaveGoal = () => {
    if (!title || !target) {
      Alert.alert("Missing Fields", "Please enter a name and target amount.");
      return;
    }

    const targetVal = parseFloat(target);
    const currentVal = parseFloat(current) || 0;
    const theme = GOAL_ICONS[selectedIconIdx];

    if (editingId) {
      // Edit Mode
      setGoals(prev => prev.map(g => g.id === editingId ? {
        ...g,
        title,
        targetAmount: targetVal,
        currentAmount: currentVal,
        icon: theme.icon,
        color: theme.color
      } : g));
    } else {
      // Create Mode
      const newGoal: Goal = {
        id: Date.now().toString(),
        title,
        targetAmount: targetVal,
        currentAmount: currentVal,
        icon: theme.icon,
        color: theme.color,
      };
      setGoals([...goals, newGoal]);
    }

    setModalVisible(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleDeleteGoal = () => {
    if (!editingId) return;
    Alert.alert("Delete Goal", "Are you sure you want to delete this goal?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          setGoals(prev => prev.filter(g => g.id !== editingId));
          setModalVisible(false);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    ]);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(value);
  };

  const renderGoalCard = ({ item }: { item: Goal }) => {
    const progress = Math.min((item.currentAmount / item.targetAmount) * 100, 100);

    return (
      <Pressable
        style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.98 }] }]}
        onPress={() => openEditModal(item)}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconContainer, { backgroundColor: item.color + '15' }]}>
            <Feather name={item.icon} size={20} color={item.color} />
          </View>
          <View style={styles.percentBadge}>
            <Text style={[styles.percentText, { color: item.color }]}>{progress.toFixed(0)}%</Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.cardAmount}>{formatCurrency(item.currentAmount)}</Text>
          <Text style={styles.cardTarget}>of {formatCurrency(item.targetAmount)}</Text>
        </View>

        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${progress}%`,
                backgroundColor: item.color
              }
            ]}
          />
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Goals</Text>
          <Text style={styles.headerSubtitle}>Turn dreams into reality</Text>
        </View>
        <Pressable
          style={styles.addBtn}
          onPress={openAddModal}
        >
          <Feather name="plus" size={24} color="#fff" />
        </Pressable>
      </View>

      {/* Content */}
      <FlatList
        data={goals}
        renderItem={renderGoalCard}
        keyExtractor={item => item.id}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between' }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconBg}>
              <Feather name="target" size={48} color={COLORS.primary} />
            </View>
            <Text style={styles.emptyTitle}>No Goals Yet</Text>
            <Text style={styles.emptyText}>Tap the + button to create your first saving goal.</Text>
          </View>
        }
      />

      {/* Add/Edit Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingId ? 'Edit Goal' : 'New Goal'}</Text>
              <Pressable onPress={() => setModalVisible(false)} style={{ padding: 4 }}>
                <Feather name="x" size={24} color={COLORS.text} />
              </Pressable>
            </View>

            <View style={styles.formContainer}>
              {/* Icon Picker */}
              <View style={{ marginBottom: SPACING.l }}>
                <Text style={styles.label}>Choose Icon</Text>
                <View style={styles.iconGrid}>
                  {GOAL_ICONS.map((t, idx) => (
                    <Pressable
                      key={idx}
                      onPress={() => {
                        setSelectedIconIdx(idx);
                        Haptics.selectionAsync();
                      }}
                      style={[
                        styles.iconOption,
                        selectedIconIdx === idx && { borderColor: t.color, backgroundColor: t.color + '20' }
                      ]}>
                      <Feather name={t.icon} size={20} color={selectedIconIdx === idx ? t.color : COLORS.textSecondary} />
                    </Pressable>
                  ))}
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.label}>Goal Name</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. New Macbook"
                  placeholderTextColor={COLORS.textMuted}
                  value={title}
                  onChangeText={setTitle}
                />
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: SPACING.m }]}>
                  <Text style={styles.label}>Target ({'\u20B9'})</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="50000"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={target}
                    onChangeText={setTarget}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Saved ({'\u20B9'})</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="numeric"
                    value={current}
                    onChangeText={setCurrent}
                  />
                </View>
              </View>

              <Pressable style={styles.submitBtn} onPress={handleSaveGoal}>
                <Text style={styles.submitBtnText}>{editingId ? 'Save Changes' : 'Create Goal'}</Text>
              </Pressable>

              {editingId && (
                <Pressable style={styles.deleteBtn} onPress={handleDeleteGoal}>
                  <Text style={styles.deleteBtnText}>Delete Goal</Text>
                </Pressable>
              )}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.l,
    marginBottom: SPACING.l,
  },
  headerTitle: {
    ...FONTS.heavy,
    fontSize: 32,
    color: COLORS.text,
    letterSpacing: -1,
  },
  headerSubtitle: {
    ...FONTS.medium,
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: -4,
  },
  addBtn: {
    backgroundColor: COLORS.primary,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.medium,
  },

  // List
  listContent: {
    paddingHorizontal: SPACING.l,
    paddingBottom: 120, // Space for tab bar
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: COLORS.surface,
    borderRadius: SIZES.borderRadius,
    padding: SPACING.m,
    marginBottom: SPACING.m,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.m,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percentBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: COLORS.surfaceHighlight,
  },
  percentText: {
    ...FONTS.bold,
    fontSize: 11,
  },
  cardContent: {
    marginBottom: SPACING.m,
  },
  cardTitle: {
    ...FONTS.bold,
    fontSize: 16,
    color: COLORS.text,
    marginBottom: 4,
  },
  cardAmount: {
    ...FONTS.bold,
    fontSize: 18,
    color: COLORS.text,
  },
  cardTarget: {
    ...FONTS.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: COLORS.surfaceHighlight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },

  // Empty State
  emptyState: {
    marginTop: 60,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconBg: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surfaceHighlight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.l,
  },
  emptyTitle: {
    ...FONTS.bold,
    fontSize: 20,
    color: COLORS.text,
    marginBottom: SPACING.s,
  },
  emptyText: {
    ...FONTS.regular,
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    padding: SPACING.m,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: SPACING.l,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.large,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.l,
  },
  modalTitle: {
    ...FONTS.bold,
    fontSize: 20,
    color: COLORS.text,
  },
  formContainer: {},
  inputGroup: {
    marginBottom: SPACING.m,
  },
  row: {
    flexDirection: 'row',
  },
  label: {
    ...FONTS.medium,
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  input: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: SPACING.m,
    color: COLORS.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceHighlight,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: SPACING.m,
    ...SHADOWS.medium,
  },
  submitBtnText: {
    ...FONTS.bold,
    color: '#fff',
    fontSize: 16,
  },
  deleteBtn: {
    marginTop: SPACING.m,
    paddingVertical: 12,
    alignItems: 'center',
  },
  deleteBtnText: {
    ...FONTS.medium,
    color: COLORS.error,
    fontSize: 14,
  }
});
