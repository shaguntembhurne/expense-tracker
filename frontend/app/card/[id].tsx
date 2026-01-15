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
    LayoutAnimation,
    UIManager,
    Modal,
    TextInput,
    Alert,
    KeyboardAvoidingView
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as API from '@/services/api';
import { COLORS, SPACING, SHADOWS, FONTS, SIZES } from '../../constants/theme';

// ==========================================
// CONFIGURATION & THEME
// ==========================================

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 48;

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

const CHART_CONFIG = {
    backgroundGradientFrom: COLORS.surface,
    backgroundGradientTo: COLORS.surface,
    color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`,
    strokeWidth: 3,
    barPercentage: 0.5,
    decimalPlaces: 0,
    labelColor: (opacity = 1) => `rgba(148, 163, 184, ${opacity})`,
    propsForDots: {
        r: "5",
        strokeWidth: "2",
        stroke: "#ffffff",
        fill: COLORS.primary
    },
    propsForBackgroundLines: {
        strokeDasharray: "",
        stroke: COLORS.border,
        strokeWidth: 1,
        strokeOpacity: 0.5
    }
};

const formatINR = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount);
};

// ==========================================
// SUB-COMPONENTS
// ==========================================

const ProgressBar = ({ percent, color, height = 8 }: { percent: number, color: string, height?: number }) => (
    <View style={[styles.progressTrack, { height }]}>
        <View style={[styles.progressFill, { width: `${Math.min(percent, 100)}%`, backgroundColor: color, height }]} />
    </View>
);

const StatusBadge = ({ status, color }: { status: string, color: string }) => (
    <View style={[styles.badge, { backgroundColor: color + '15' }]}>
        <View style={[styles.badgeDot, { backgroundColor: color }]} />
        <Text style={[styles.badgeText, { color: color }]}>{status}</Text>
    </View>
);

// ==========================================
// MAIN SCREEN
// ==========================================

export default function UnifiedCardScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const insets = useSafeAreaInsets();

    // State
    const [activeTab, setActiveTab] = useState<'insights' | 'goals'>('insights');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Data
    const [insights, setInsights] = useState<API.CardInsightResponse | null>(null);
    const [goals, setGoals] = useState<API.Goal[]>([]);

    // Interaction
    const [showComparisonChart, setShowComparisonChart] = useState(false);

    // Goals Modal
    const [modalVisible, setModalVisible] = useState(false);
    const [goalName, setGoalName] = useState('');
    const [goalTarget, setGoalTarget] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingGoal, setEditingGoal] = useState<API.Goal | null>(null);

    useEffect(() => {
        fetchData();
    }, [id]);

    const fetchData = async () => {
        if (!id) return;
        setLoading(true);
        setError(null);
        try {
            const cardId = Number(id);

            // Parallel fetch for speed
            const [insightsData, goalsData] = await Promise.all([
                API.fetchCardInsights(cardId),
                API.fetchGoals(cardId)
            ]);

            setInsights(insightsData);
            setGoals(goalsData);
        } catch (err: any) {
            console.error(err);
            setError(err.message || "Failed to load card data");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveGoal = async () => {
        if (!goalName || !goalTarget) {
            Alert.alert("Missing Fields", "Please enter goal name and target amount.");
            return;
        }
        setIsSubmitting(true);
        try {
            const amount = parseFloat(goalTarget);
            if (editingGoal) {
                await API.updateGoal(editingGoal.id, { name: goalName, target_amount: amount });
            } else {
                await API.createGoal(Number(id), { name: goalName, target_amount: amount });
            }
            await fetchData(); // Refresh data
            setModalVisible(false);
            setEditingGoal(null);
            setGoalName('');
            setGoalTarget('');
        } catch (err: any) {
            Alert.alert("Error", err.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteGoal = async (goalId: number) => {
        Alert.alert("Delete Goal", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await API.deleteGoal(goalId);
                        fetchData();
                    } catch (e: any) {
                        Alert.alert("Error", e.message);
                    }
                }
            }
        ]);
    };

    const openEditGoal = (goal: API.Goal) => {
        setEditingGoal(goal);
        setGoalName(goal.name);
        setGoalTarget(goal.target_amount.toString());
        setModalVisible(true);
    };

    const openCreateGoal = () => {
        setEditingGoal(null);
        setGoalName('');
        setGoalTarget('');
        setModalVisible(true);
    };

    const toggleComparison = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setShowComparisonChart(!showComparisonChart);
    };

    if (loading && !insights) {
        return (
            <View style={[styles.container, styles.centerContent]}>
                <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
        );
    }

    if (error || !insights) {
        return (
            <View style={[styles.container, styles.centerContent]}>
                <Feather name="alert-triangle" size={48} color={COLORS.error} />
                <Text style={{ marginTop: 16, color: COLORS.text }}>{error || "Card not found"}</Text>
                <TouchableOpacity onPress={fetchData} style={{ marginTop: 20 }}>
                    <Text style={{ color: COLORS.primary, fontWeight: 'bold' }}>Retry</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 40 }}>
                    <Text style={{ color: COLORS.textSecondary }}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    // Calculations for Insights
    const budgetPercent = (insights.budget.spent / insights.budget.limit) * 100;
    const budgetColor = budgetPercent > 100 ? COLORS.error : budgetPercent > 80 ? COLORS.warning : COLORS.success;
    const isTrendUp = insights.comparison.trend > 0;

    // Dynamic Header Colors
    const headerBg = insights.color || COLORS.surface;
    const headerTitleColor = insights.color ? '#fff' : COLORS.text;
    const headerSubColor = insights.color ? 'rgba(255,255,255,0.8)' : COLORS.textSecondary;
    const backBtnColor = insights.color ? '#fff' : COLORS.text;
    const activeTabColor = insights.color ? insights.color : COLORS.primary;

    return (
        <View style={[styles.container, { backgroundColor: COLORS.background }]}>
            <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

            {/* HEADER */}
            <View style={[styles.header, { backgroundColor: headerBg, paddingTop: Math.max(insets.top, 24) }]}>
                <View style={styles.headerTop}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Feather name="arrow-left" size={24} color={backBtnColor} />
                    </TouchableOpacity>
                    <View style={styles.headerTextContainer}>
                        <Text style={[styles.headerTitle, { color: headerTitleColor }]}>{insights.name}</Text>
                        <Text style={[styles.headerSubtitle, { color: headerSubColor }]}>{insights.type.toUpperCase()}</Text>
                    </View>
                    <View style={{ width: 40 }} />
                </View>

                {/* TABS (In Header) */}
                <View style={styles.tabContainer}>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'insights' && styles.activeTab]}
                        onPress={() => setActiveTab('insights')}
                    >
                        <Text style={[styles.tabText, activeTab === 'insights' ? { color: activeTabColor, fontWeight: 'bold' } : { color: headerSubColor }]}>Insights</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, activeTab === 'goals' && styles.activeTab]}
                        onPress={() => setActiveTab('goals')}
                    >
                        <Text style={[styles.tabText, activeTab === 'goals' ? { color: activeTabColor, fontWeight: 'bold' } : { color: headerSubColor }]}>Goals</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* INSIGHTS VIEW */}
                {activeTab === 'insights' && (
                    <>
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text style={styles.sectionTitle}>Budget Usage</Text>
                                <Text style={styles.sectionValue}>
                                    {formatINR(insights.budget.spent)} <Text style={styles.textMuted}>/ {formatINR(insights.budget.limit)}</Text>
                                </Text>
                            </View>
                            <ProgressBar percent={budgetPercent} color={budgetColor} height={8} />
                            <View style={styles.budgetFooter}>
                                <Text style={styles.budgetPercent}>{budgetPercent.toFixed(0)}% Used</Text>
                            </View>
                        </View>

                        {/* Comparison Chart */}
                        <TouchableOpacity
                            activeOpacity={0.9}
                            onPress={toggleComparison}
                            style={[styles.chartCard, showComparisonChart && styles.cardExpanded]}
                        >
                            <View style={styles.cardHeaderRow}>
                                <View>
                                    <Text style={styles.cardTitleSm}>Spend vs Last Month</Text>
                                    {!showComparisonChart && (
                                        <Text style={[styles.trendBig, { color: isTrendUp ? COLORS.error : COLORS.success }]}>
                                            {isTrendUp ? '+' : ''}{insights.comparison.trend}%
                                        </Text>
                                    )}
                                </View>
                                <Feather name={showComparisonChart ? "minimize-2" : "bar-chart-2"} size={20} color={COLORS.textSecondary} />
                            </View>

                            {showComparisonChart ? (
                                <View style={{ marginTop: 16 }}>
                                    <LineChart
                                        data={{
                                            labels: insights.comparison.labels,
                                            datasets: [
                                                { data: insights.comparison.dailyThis, color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`, strokeWidth: 3 },
                                                { data: insights.comparison.dailyLast, color: (opacity = 1) => `rgba(148, 163, 184, ${opacity})`, strokeWidth: 2 }
                                            ],
                                            legend: ["This Month", "Last Month"]
                                        }}
                                        width={CHART_WIDTH}
                                        height={220}
                                        chartConfig={CHART_CONFIG}
                                        bezier
                                        style={styles.chartStyle}
                                    />
                                </View>
                            ) : (
                                <View style={styles.compareRow}>
                                    <View>
                                        <Text style={styles.compareLabel}>Last Month</Text>
                                        <Text style={styles.compareValue}>{formatINR(insights.comparison.lastMonth)}</Text>
                                    </View>
                                    <View style={styles.dividerVertical} />
                                    <View>
                                        <Text style={styles.compareLabel}>This Month</Text>
                                        <Text style={styles.compareValue}>{formatINR(insights.comparison.thisMonth)}</Text>
                                    </View>
                                </View>
                            )}
                        </TouchableOpacity>

                        {/* Categories */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Top Categories</Text>
                            <View style={styles.cardContainer}>
                                {insights.categories.map((cat, index) => (
                                    <View key={cat.id} style={[styles.healthRow, index !== insights.categories.length - 1 && styles.borderBottom]}>
                                        <View style={styles.healthLeft}>
                                            <View style={[styles.iconBox, { backgroundColor: COLORS.surfaceHighlight }]}>
                                                <Feather name={cat.icon as any} size={18} color={COLORS.text} />
                                            </View>
                                            <Text style={styles.rowTitle}>{cat.name}</Text>
                                        </View>
                                        <StatusBadge status={cat.status} color={cat.color} />
                                    </View>
                                ))}
                            </View>
                        </View>

                        {/* Suggestions */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Smart Insights</Text>
                            {insights.suggestions.map((text: string, index: number) => (
                                <View key={index} style={styles.suggestionCard}>
                                    <Feather name="zap" size={20} color="#fbbf24" style={{ marginTop: 2 }} />
                                    <Text style={styles.suggestionText}>{text}</Text>
                                </View>
                            ))}
                        </View>
                    </>
                )}

                {/* GOALS VIEW */}
                {activeTab === 'goals' && (
                    <View style={{ paddingHorizontal: SPACING.l, paddingTop: SPACING.m }}>
                        <TouchableOpacity style={[styles.addGoalBtn, { backgroundColor: activeTabColor }]} onPress={openCreateGoal}>
                            <Feather name="plus" size={20} color="#fff" />
                            <Text style={styles.addGoalText}>Create New Goal</Text>
                        </TouchableOpacity>

                        {goals.length === 0 ? (
                            <View style={styles.emptyState}>
                                <Feather name="target" size={48} color={COLORS.border} />
                                <Text style={styles.emptyText}>No goals set for this card yet.</Text>
                                <Text style={styles.emptySubText}>Set a target to track your savings or limits.</Text>
                            </View>
                        ) : (
                            goals.map(goal => {
                                const current = parseFloat(goal.current_amount);
                                const target = parseFloat(goal.target_amount);
                                const percent = (current / target) * 100;
                                const color = percent >= 100 ? COLORS.success : percent > 50 ? COLORS.primary : COLORS.warning;

                                return (
                                    <View key={goal.id} style={styles.goalCard}>
                                        <View style={styles.goalHeader}>
                                            <Text style={styles.goalTitle}>{goal.name}</Text>
                                            <View style={{ flexDirection: 'row' }}>
                                                <TouchableOpacity onPress={() => openEditGoal(goal)} style={{ marginRight: 12 }}>
                                                    <Feather name="edit-2" size={18} color={COLORS.textSecondary} />
                                                </TouchableOpacity>
                                                <TouchableOpacity onPress={() => handleDeleteGoal(goal.id)}>
                                                    <Feather name="trash-2" size={18} color={COLORS.error} />
                                                </TouchableOpacity>
                                            </View>
                                        </View>

                                        <View style={styles.goalAmounts}>
                                            <Text style={styles.goalCurrent}>{formatINR(current)}</Text>
                                            <Text style={styles.goalTarget}>of {formatINR(target)}</Text>
                                        </View>

                                        <ProgressBar percent={percent} color={color} height={10} />
                                        <Text style={styles.goalPercent}>{percent.toFixed(0)}% Completed</Text>
                                    </View>
                                );
                            })
                        )}
                    </View>
                )}

            </ScrollView>

            {/* CREATE/EDIT MODAL */}
            <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeaderRow}>
                            <Text style={styles.modalTitle}>{editingGoal ? 'Edit Goal' : 'New Goal'}</Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)}>
                                <Feather name="x" size={24} color={COLORS.text} />
                            </TouchableOpacity>
                        </View>

                        <Text style={styles.label}>Goal Name</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g. Vacation Fund"
                            value={goalName}
                            onChangeText={setGoalName}
                            placeholderTextColor={COLORS.textMuted}
                        />

                        <Text style={styles.label}>Target Amount</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="0.00"
                            keyboardType="numeric"
                            value={goalTarget}
                            onChangeText={setGoalTarget}
                            placeholderTextColor={COLORS.textMuted}
                        />

                        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: activeTabColor }]} onPress={handleSaveGoal} disabled={isSubmitting}>
                            {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Goal</Text>}
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    centerContent: { justifyContent: 'center', alignItems: 'center' },
    scrollContent: { paddingBottom: 100, paddingTop: 16 },

    // Header
    header: {
        paddingBottom: SPACING.m,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        ...SHADOWS.medium,
        zIndex: 10,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.l,
        marginBottom: 16,
    },
    backBtn: { padding: 8, marginLeft: -8 },
    headerTextContainer: { alignItems: 'center' },
    headerTitle: { ...FONTS.bold, fontSize: 18, color: COLORS.text },
    headerSubtitle: { ...FONTS.medium, fontSize: 12, color: COLORS.textSecondary },

    // Tabs
    tabContainer: {
        flexDirection: 'row',
        marginHorizontal: SPACING.l,
        backgroundColor: 'rgba(255,255,255,0.2)',
        borderRadius: 12,
        padding: 4
    },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
    activeTab: { backgroundColor: '#fff', ...SHADOWS.small },
    tabText: { ...FONTS.medium },

    // Sections
    section: { paddingHorizontal: SPACING.l, marginBottom: SPACING.xl },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: SPACING.m },
    sectionTitle: { fontSize: 16, ...FONTS.bold, color: COLORS.text },
    sectionValue: { fontSize: 16, ...FONTS.bold, color: COLORS.text },
    textMuted: { color: COLORS.textSecondary, fontSize: 14, ...FONTS.regular },

    // Budget
    progressTrack: { width: '100%', backgroundColor: COLORS.surfaceHighlight, borderRadius: 8, overflow: 'hidden' },
    progressFill: { borderRadius: 8 },
    budgetFooter: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
    budgetPercent: { fontSize: 12, ...FONTS.bold, color: COLORS.textSecondary },

    // Charts
    chartCard: { backgroundColor: COLORS.surface, borderRadius: SIZES.borderRadius, padding: SPACING.m, marginHorizontal: SPACING.l, marginBottom: SPACING.l, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.small },
    cardExpanded: { borderColor: COLORS.primary },
    cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
    cardTitleSm: { fontSize: 14, ...FONTS.bold, color: COLORS.text },
    trendBig: { fontSize: 24, ...FONTS.heavy, marginTop: 8 },
    compareRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: SPACING.m },
    compareLabel: { fontSize: 12, color: COLORS.textSecondary },
    compareValue: { fontSize: 18, ...FONTS.bold, color: COLORS.text },
    dividerVertical: { width: 1, backgroundColor: COLORS.border, height: '100%' },
    chartStyle: { marginVertical: 8, borderRadius: 16, right: 16 },

    // Categories
    cardContainer: { backgroundColor: COLORS.surface, borderRadius: SIZES.borderRadius, padding: 4, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.small },
    healthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.m },
    borderBottom: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
    healthLeft: { flexDirection: 'row', alignItems: 'center' },
    iconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    rowTitle: { fontSize: 14, ...FONTS.bold, color: COLORS.text },
    badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    badgeDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
    badgeText: { fontSize: 11, ...FONTS.medium },

    // Suggestions
    suggestionCard: { flexDirection: 'row', backgroundColor: 'rgba(245, 158, 11, 0.1)', padding: 16, borderRadius: SIZES.borderRadius, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.3)' },
    suggestionText: { flex: 1, marginLeft: 12, fontSize: 13, color: COLORS.warning, lineHeight: 18, ...FONTS.medium },

    // Goals
    addGoalBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: 12, marginBottom: 20 },
    addGoalText: { color: '#fff', ...FONTS.bold, marginLeft: 8 },
    emptyState: { alignItems: 'center', paddingVertical: 40 },
    emptyText: { ...FONTS.bold, fontSize: 16, color: COLORS.text, marginTop: 16 },
    emptySubText: { ...FONTS.medium, fontSize: 14, color: COLORS.textSecondary, marginTop: 8 },
    goalCard: { backgroundColor: COLORS.surface, padding: 16, borderRadius: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border, ...SHADOWS.small },
    goalHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
    goalTitle: { ...FONTS.bold, fontSize: 16, color: COLORS.text },
    goalAmounts: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 12 },
    goalCurrent: { ...FONTS.heavy, fontSize: 20, color: COLORS.text, marginRight: 4 },
    goalTarget: { ...FONTS.medium, fontSize: 14, color: COLORS.textSecondary },
    goalPercent: { ...FONTS.medium, fontSize: 12, color: COLORS.textSecondary, marginTop: 8, textAlign: 'right' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, ...SHADOWS.large },
    modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    modalTitle: { ...FONTS.bold, fontSize: 20, color: COLORS.text },
    label: { ...FONTS.bold, fontSize: 14, color: COLORS.text, marginBottom: 8, marginTop: 16 },
    input: { backgroundColor: COLORS.surfaceHighlight, padding: 16, borderRadius: 12, fontSize: 16, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border },
    saveBtn: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 32 },
    saveBtnText: { ...FONTS.bold, color: '#fff', fontSize: 16 },
});
