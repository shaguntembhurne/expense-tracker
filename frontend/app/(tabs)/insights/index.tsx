import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Dimensions,
  StatusBar,
  Platform,
  TouchableOpacity,
  ActivityIndicator,
  SafeAreaView,
  LayoutAnimation,
  Alert,
  Modal,
  TextInput,
  Switch,
  KeyboardAvoidingView
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useLocalSearchParams } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as API from '@/services/api';
import { COLORS, SPACING, SHADOWS, FONTS, SIZES } from '../../../constants/theme';

// ==========================================
// CONFIGURATION & THEME
// ==========================================

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48;

// ==========================================
// SUB-COMPONENTS
// ==========================================

const InsightCard = ({ title, value, subtext, trend, type }: any) => {
  let color = COLORS.primary;
  if (type === 'warning') color = COLORS.warning;
  if (type === 'success') color = COLORS.success;
  if (type === 'error') color = COLORS.error;

  return (
    <View style={styles.insightCard}>
      <View style={[styles.iconBox, { backgroundColor: `${color}15` }]}>
        <Feather name={type === 'warning' ? 'alert-triangle' : 'trending-up'} size={18} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.insightValue}>{value}</Text>
        <Text style={styles.insightTitle}>{title}</Text>
      </View>
      {trend && <Text style={[styles.trendText, { color: trend > 0 ? COLORS.error : COLORS.success }]}>{trend > 0 ? '+' : ''}{trend}%</Text>}
    </View>
  );
};

// ==========================================
// MAIN SCREEN
// ==========================================

export default function InsightsScreen() {
  const { cardId } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<API.CardInsightResponse | null>(null);
  const [activeGoals, setActiveGoals] = useState<API.Goal[]>([]);

  // Modal State
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleAmount, setRuleAmount] = useState('');
  const [ruleInterval, setRuleInterval] = useState('monthly');
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, [cardId]);

  const loadData = async () => {
    try {
      setLoading(true);
      let targetId = cardId;
      if (!targetId) {
        const cards = await API.fetchCards();
        if (cards.length > 0) targetId = cards[0].id.toString();
        else return;
      }

      const [insights, goals] = await Promise.all([
        API.fetchCardInsights(Number(targetId)),
        API.fetchGoals(Number(targetId))
      ]);

      setData(insights);
      setActiveGoals(goals);

    } catch (err) {
      console.warn(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRule = async () => {
    if (!ruleName || !ruleAmount || !data) return;
    setSubmitting(true);
    try {
      await API.createSubscription(Number(data.id), {
        name: ruleName,
        amount: parseFloat(ruleAmount),
        interval: ruleInterval,
        icon: 'credit-card',
        goal_id: selectedGoalId || undefined
      });
      setShowRuleModal(false);
      setRuleName('');
      setRuleAmount('');
      setSelectedGoalId(null);
      loadData(); // Refresh
      Alert.alert("Success", "Auto-cut rule created.");
    } catch (e: any) {
      Alert.alert("Error", e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRule = async (id: number) => {
    Alert.alert("Delete Rule", "Are you sure you want to delete this auto-cut rule?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive", onPress: async () => {
          try {
            await API.deleteSubscription(id);
            loadData();
          } catch (e) { Alert.alert("Error", "Could not delete rule."); }
        }
      }
    ]);
  };

  if (loading || !data) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const budgetPercent = (data.budget.spent / data.budget.limit) * 100;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Overview</Text>
          <Text style={styles.headerSubtitle}>{data.name}</Text>
        </View>
        <TouchableOpacity onPress={() => setShowRuleModal(true)} style={styles.addBtn}>
          <Feather name="plus" size={20} color="#fff" />
          <Text style={styles.addBtnText}>New Rule</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* 1. GRID OF CARDS */}
        <View style={styles.grid}>
          <InsightCard
            title="Spent this Month"
            value={`₹${data.budget.spent.toLocaleString()}`}
            type={budgetPercent > 80 ? 'warning' : 'info'}
          />
          <InsightCard
            title="Budget Used"
            value={`${budgetPercent.toFixed(1)}%`}
            type={budgetPercent > 100 ? 'error' : 'success'}
          />
        </View>

        {/* 2. SPENDING TREND CHART */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spending Trend</Text>
          <View style={styles.chartContainer}>
            <LineChart
              data={{
                labels: data.comparison.labels,
                datasets: [{ data: data.comparison.dailyThis }]
              }}
              width={CHART_WIDTH}
              height={200}
              chartConfig={{
                backgroundColor: COLORS.surface,
                backgroundGradientFrom: COLORS.surface,
                backgroundGradientTo: COLORS.surface,
                decimalPlaces: 0,
                color: (opacity = 1) => `rgba(79, 70, 229, ${opacity})`,
                labelColor: (opacity = 1) => `rgba(100, 116, 139, ${opacity})`,
                propsForDots: { r: "4", strokeWidth: "2", stroke: "#fff", fill: COLORS.primary }
              }}
              bezier
              style={{ marginVertical: 8, borderRadius: 16 }}
            />
          </View>
        </View>

        {/* 3. AUTO-CUT RULES */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Auto-Cut Rules</Text>
          {data.subscriptions.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="layers" size={24} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No auto-cut rules active.</Text>
            </View>
          ) : (
            data.subscriptions.map(sub => (
              <View key={sub.id} style={styles.ruleCard}>
                <View style={styles.ruleLeft}>
                  <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                    <Feather name="repeat" size={18} color={COLORS.text} />
                  </View>
                  <View>
                    <Text style={styles.ruleName}>{sub.name}</Text>
                    <Text style={styles.ruleDetail}>{sub.interval} • {sub.goal_id ? 'Linked to Goal' : 'Expense'}</Text>
                  </View>
                </View>
                <View style={styles.ruleRight}>
                  <Text style={styles.ruleAmount}>₹{parseFloat(sub.amount).toLocaleString()}</Text>
                  <TouchableOpacity onPress={() => handleDeleteRule(sub.id)}>
                    <Feather name="trash-2" size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* CREATE RULE MODAL */}
      <Modal visible={showRuleModal} animationType="slide" transparent>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalContainer}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Auto-Cut Rule</Text>
              <TouchableOpacity onPress={() => setShowRuleModal(false)}>
                <Feather name="x" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Rule Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Rent, SIP"
                value={ruleName}
                onChangeText={setRuleName}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Amount (₹)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                keyboardType="numeric"
                value={ruleAmount}
                onChangeText={setRuleAmount}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Link to Goal (Optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                <TouchableOpacity
                  style={[styles.chip, selectedGoalId === null && styles.chipActive]}
                  onPress={() => setSelectedGoalId(null)}
                >
                  <Text style={[styles.chipText, selectedGoalId === null && styles.chipTextActive]}>None</Text>
                </TouchableOpacity>
                {activeGoals.map(g => (
                  <TouchableOpacity
                    key={g.id}
                    style={[styles.chip, selectedGoalId === g.id && styles.chipActive]}
                    onPress={() => setSelectedGoalId(g.id)}
                  >
                    <Text style={[styles.chipText, selectedGoalId === g.id && styles.chipTextActive]}>{g.name}</Text>

                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleCreateRule} disabled={submitting}>
              {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Create Rule</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 50,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center'
  },
  header: {
    paddingHorizontal: SPACING.l,
    paddingBottom: SPACING.m,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  headerTitle: {
    ...FONTS.heavy,
    fontSize: 28,
    color: COLORS.text,
  },
  headerSubtitle: {
    ...FONTS.medium,
    fontSize: 14,
    color: COLORS.textSecondary
  },
  addBtn: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    alignItems: 'center',
    gap: 6
  },
  addBtnText: {
    ...FONTS.bold,
    color: '#fff',
    fontSize: 14
  },
  scrollContent: {
    paddingBottom: 40
  },

  // GRID
  grid: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: SPACING.l,
    marginBottom: SPACING.l
  },
  insightCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12
  },
  insightValue: {
    fontSize: 20,
    ...FONTS.bold,
    color: COLORS.text,
    marginBottom: 2
  },
  insightTitle: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  trendText: {
    position: 'absolute',
    top: 16,
    right: 16,
    fontSize: 12,
    ...FONTS.bold
  },

  // SECTION
  section: {
    marginBottom: SPACING.xl,
    paddingHorizontal: SPACING.l
  },
  sectionTitle: {
    fontSize: 18,
    ...FONTS.bold,
    color: COLORS.text,
    marginBottom: 16
  },
  chartContainer: {
    padding: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small,
    alignItems: 'center'
  },

  // RULES
  emptyState: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceHighlight,
    borderRadius: 16,
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: COLORS.border
  },
  emptyText: {
    marginTop: 8,
    color: COLORS.textSecondary,
    ...FONTS.medium
  },
  ruleCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.small
  },
  ruleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  ruleName: {
    fontSize: 16,
    ...FONTS.bold,
    color: COLORS.text
  },
  ruleDetail: {
    fontSize: 12,
    color: COLORS.textSecondary
  },
  ruleRight: {
    alignItems: 'flex-end',
    gap: 8
  },
  ruleAmount: {
    fontSize: 16,
    ...FONTS.bold,
    color: COLORS.text
  },

  // MODAL
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)'
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    minHeight: 400
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24
  },
  modalTitle: {
    fontSize: 20,
    ...FONTS.bold,
    color: COLORS.text
  },
  formGroup: {
    marginBottom: 20
  },
  label: {
    fontSize: 14,
    ...FONTS.medium,
    color: COLORS.textSecondary,
    marginBottom: 8
  },
  input: {
    backgroundColor: COLORS.surfaceHighlight,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 12
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 16,
    ...FONTS.bold
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceHighlight,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary
  },
  chipText: {
    fontSize: 14,
    color: COLORS.textSecondary
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: '600'
  }
});