import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  FlatList,
  Modal,
  TextInput,
  Alert,
  StatusBar,
  Dimensions,
  Animated,
  PanResponder,
  Platform,
  KeyboardAvoidingView,
  LayoutAnimation,
  UIManager,
  Switch,
  Vibration,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as API from '../../services/api';
import { useRouter } from 'expo-router';
import { COLORS } from '../../constants/theme';


// ==========================================
// CONFIGURATION & UTILS
// ==========================================

const { width } = Dimensions.get('window');
const CARD_WIDTH = width * 0.85;
const CARD_ASPECT_RATIO = 0.63;
const CARD_HEIGHT = CARD_WIDTH * CARD_ASPECT_RATIO;
const SPACING = (width - CARD_WIDTH) / 2;
const STATUS_BAR_HEIGHT = Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0;

// Improve animation smoothnes
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const CATEGORIES = [
  { id: 'General', icon: 'star', color: '#64748b' },
  { id: 'Food', icon: 'coffee', color: '#f59e0b' },
  { id: 'Travel', icon: 'map-pin', color: '#3b82f6' },
  { id: 'Shopping', icon: 'shopping-bag', color: '#ec4899' },
  { id: 'Bills', icon: 'file-text', color: '#ef4444' },
  { id: 'Entertainment', icon: 'music', color: '#8b5cf6' },
  { id: 'Health', icon: 'heart', color: '#10b981' },
  { id: 'Other', icon: 'tag', color: '#6366f1' },
];

const CARD_COLORS = [
  '#0f172a', // Slate (Default)
  '#334155', // Light Slate
  '#1e293b', // Dark Blue
  '#b91c1c', // Red
  '#047857', // Emerald
  '#1d4ed8', // Blue
  '#7e22ce', // Purple
  '#be185d', // Pink
  '#c2410c', // Orange
];

const formatINR = (amount: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
};

const triggerHaptic = (type: 'light' | 'medium' | 'heavy' | 'selection' | 'error' | 'success') => {
  switch (type) {
    case 'light': Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); break;
    case 'medium': Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); break;
    case 'heavy': Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy); break;
    case 'selection': Haptics.selectionAsync(); break;
    case 'error': Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); break;
    case 'success': Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); break;
    default: Vibration.vibrate(10);
  }
};

const getThemeForType = (type: string) => {
  switch (type) {
    case 'credit': return COLORS.primary;
    case 'savings': return COLORS.secondary;
    case 'cash': return COLORS.warning;
    case 'placeholder': return COLORS.surfaceHighlight;
    default: return COLORS.info;
  }
};

// ==========================================
// DOMAIN MODELS
// ==========================================

type WalletType = 'debit' | 'credit' | 'savings' | 'cash' | 'placeholder';
type TransactionType = 'credit' | 'debit' | 'transfer_out' | 'transfer_in';

interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  balance: number;
  limit: number | null;
  isFrozen: boolean;
  theme: string;
  last4: string;
  createdAt: number;
}

interface Transaction {
  id: string;
  walletId: string;
  relatedWalletId?: string;
  amount: number;
  type: TransactionType;
  description: string;
  category?: string;
  timestamp: number;
}

// ==========================================
// API LAYER (CUSTOM HOOK)
// ==========================================

function useBankingSystem() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  // Centralized auth error handler
  const handleApiError = useCallback((error: any, fallbackMessage: string): boolean => {
    if (error instanceof API.UnauthorizedError) {
      console.log("🔒 Unauthorized - redirecting to login");
      router.replace('/auth');
      return true; // Error was handled
    }
    return false; // Error was not auth-related
  }, [router]);

  // MAPPERS
  const mapCardToWallet = (card: API.Card): Wallet => ({
    id: String(card.id),
    name: card.wallet_name,
    type: card.card_type as WalletType,
    balance: parseFloat(card.balance),
    limit: card.spending_limit ? parseFloat(card.spending_limit as any) : null,
    isFrozen: card.is_frozen,
    theme: card.color || getThemeForType(card.card_type),
    last4: String(card.id).padStart(4, '0').slice(-4),
    createdAt: new Date(card.created_at).getTime(),
  });

  const mapTxnToTransaction = (txn: API.Transaction): Transaction => ({
    id: String(txn.id),
    walletId: String(txn.card_id),
    amount: parseFloat(txn.amount),
    type: txn.transaction_type === 'add' ? 'credit' : 'debit',
    description: txn.description,
    category: txn.category,
    timestamp: new Date(txn.created_at).getTime(),
  });

  // --- API: WALLETS ---

  const fetchWallets = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const cards = await API.fetchCards();
      setWallets(cards.map(mapCardToWallet));
    } catch (error: any) {
      console.error("Fetch Wallets Error", error);
      if (handleApiError(error, "Failed to load wallets")) return;
      setError(error.message || "Failed to load wallets");
    } finally {
      setLoading(false);
    }
  }, [router, handleApiError]);

  const createWallet = useCallback(async (name: string, type: WalletType, initialBalance: number) => {
    try {
      // FIX: Ensure 'placeholder' type never reaches API
      const apiType = type === 'placeholder' ? 'debit' : type;

      const newCard = await API.createCard({
        wallet_name: name || 'New Wallet',
        card_type: apiType as any,
        spending_limit: apiType === 'debit' ? 50000 : null,
      });

      if (initialBalance > 0) {
        await API.createTransaction(newCard.id, {
          transaction_type: 'add',
          amount: initialBalance,
          description: 'Opening Balance',
        });

        const updatedCard = (await API.fetchCards()).find(c => c.id === newCard.id);
        if (updatedCard) {
          const mapped = mapCardToWallet(updatedCard);
          setWallets(prev => {
            if (prev.some(p => p.id === mapped.id)) return prev;
            return [...prev, mapped];
          });
          return mapped.id;
        }
      }

      const wallet = mapCardToWallet(newCard);
      setWallets(prev => {
        if (prev.some(p => p.id === wallet.id)) return prev;
        return [...prev, wallet];
      });
      return wallet.id;
    } catch (e: any) {
      if (handleApiError(e, "Error Creating Wallet")) return null;
      Alert.alert("Error Creating Wallet", e.message);
      return null;
    }
  }, [handleApiError]);

  const updateWallet = useCallback(async (id: string, updates: Partial<Wallet>) => {
    try {
      setWallets(prev => prev.map(w => w.id === id ? { ...w, ...updates } : w));
      await API.updateCard(Number(id), {
        wallet_name: updates.name,
        is_frozen: updates.isFrozen,
        spending_limit: updates.limit,
        color: updates.theme // We map 'theme' back to 'color' for API
      });
    } catch (e: any) {
      if (handleApiError(e, "Update Failed")) return;
      Alert.alert("Update Failed", e.message);
      fetchWallets();
    }
  }, [fetchWallets, handleApiError]);

  const deleteWallet = useCallback(async (id: string) => {
    try {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setWallets(prev => prev.filter(w => w.id !== id));
      await API.deleteCard(Number(id));
    } catch (e: any) {
      if (handleApiError(e, "Delete Failed")) return;
      Alert.alert("Delete Failed", e.message);
      fetchWallets();
    }
  }, [fetchWallets, handleApiError]);

  // --- API: TRANSACTIONS ---

  // PAGINATION STATE
  const [pagination, setPagination] = useState<{ [key: string]: { offset: number, hasMore: boolean } }>({});

  // --- API: TRANSACTIONS ---

  const fetchTransactionsForWallet = useCallback(async (walletId: string, loadMore = false) => {
    if (!walletId || walletId === 'add_card_placeholder') return;

    // Prevent duplicate fetch
    if (loadMore && loading) return;

    const currentPag = pagination[walletId] || { offset: 0, hasMore: true };
    if (loadMore && !currentPag.hasMore) return;

    try {
      if (!loadMore) setLoading(true);

      const limit = 15;
      const offset = loadMore ? currentPag.offset : 0;

      const txns = await API.fetchTransactions(Number(walletId), limit, offset);
      const mapped = txns.map(mapTxnToTransaction);

      setTransactions(prev => {
        // If switching wallets (offset 0), replace. Else append.
        if (!loadMore) return mapped;

        // Dedup just in case
        const layout = [...prev, ...mapped];
        return Array.from(new Map(layout.map(item => [item.id, item])).values());
      });

      setPagination(prev => ({
        ...prev,
        [walletId]: {
          offset: offset + mapped.length,
          hasMore: mapped.length === limit
        }
      }));

    } catch (e: any) {
      if (handleApiError(e, "Failed to fetch transactions")) return;
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [pagination, loading, handleApiError]);

  const processTransaction = useCallback(async (
    walletId: string,
    type: 'add' | 'spend' | 'transfer',
    amount: number,
    description: string,
    category: string,
    targetWalletId?: string,
    goalId?: number
  ) => {
    try {
      const wallet = wallets.find(w => w.id === walletId);
      if (wallet?.isFrozen) throw new Error("Wallet is frozen");

      if (type === 'transfer' && targetWalletId) {
        await API.createTransaction(Number(walletId), {
          transaction_type: 'spend',
          amount,
          description: `Transfer to ${targetWalletId} - ${description}`,
          category: 'Transfer',
        });
        await API.createTransaction(Number(targetWalletId), {
          transaction_type: 'add',
          amount,
          description: `Transfer from ${walletId} - ${description}`,
          category: 'Transfer',
        });
      } else {
        await API.createTransaction(Number(walletId), {
          transaction_type: type === 'add' ? 'add' : 'spend',
          amount,
          description,
          category,
          goal_id: goalId
        });
      }

      fetchWallets();
      fetchTransactionsForWallet(walletId, false); // Refresh list
    } catch (e: any) {
      if (e instanceof API.UnauthorizedError) {
        handleApiError(e, "Transaction Failed");
        throw e;
      }
      throw new Error(e.message || "Transaction Failed");
    }
  }, [wallets, fetchWallets, fetchTransactionsForWallet, handleApiError]);

  const updateTransaction = useCallback(async (txId: string, newAmount: number, newDesc: string, newCategory?: string) => {
    const tx = transactions.find(t => t.id === txId);
    if (!tx) return;

    try {
      await API.updateTransaction(Number(tx.walletId), Number(txId), {
        amount: newAmount,
        description: newDesc,
        category: newCategory
      });
      fetchWallets();
      fetchTransactionsForWallet(tx.walletId);
    } catch (e: any) {
      if (handleApiError(e, "Update Failed")) return;
      Alert.alert("Update Failed", e.message);
    }
  }, [transactions, fetchWallets, fetchTransactionsForWallet, handleApiError]);

  const deleteTransaction = useCallback(async (txId: string) => {
    const tx = transactions.find(t => t.id === txId);
    if (!tx) return;

    try {
      await API.deleteTransaction(Number(tx.walletId), Number(txId));
      fetchWallets();
      fetchTransactionsForWallet(tx.walletId);
    } catch (e: any) {
      if (handleApiError(e, "Delete Failed")) return;
      Alert.alert("Delete Failed", e.message);
    }
  }, [transactions, fetchWallets, fetchTransactionsForWallet, handleApiError]);

  useEffect(() => {
    fetchWallets();
  }, [fetchWallets]);

  return {
    wallets,
    transactions,
    loading,
    error,
    api: {
      fetchWallets,
      fetchTransactionsForWallet,
      createWallet,
      updateWallet,
      deleteWallet,
      processTransaction,
      updateTransaction,
      deleteTransaction
    }
  };
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function App() {
  const router = useRouter();
  const { wallets, transactions, loading, error, api } = useBankingSystem();

  const [activeWalletId, setActiveWalletId] = useState<string | null>(null);

  // Feature 3: Idle "+" Card Construction
  const carouselData = useMemo(() => {
    const placeholder: Wallet = {
      id: 'add_card_placeholder',
      name: 'Add New',
      type: 'placeholder',
      balance: 0,
      limit: null,
      isFrozen: false,
      theme: getThemeForType('placeholder'),
      last4: '0000',
      createdAt: Date.now()
    };
    return [...wallets, placeholder];
  }, [wallets]);

  // Effect: Ensure activeWalletId is valid
  useEffect(() => {
    if (wallets.length > 0) {
      const exists = wallets.find(w => w.id === activeWalletId);
      if (!exists && activeWalletId !== 'add_card_placeholder') {
        setActiveWalletId(wallets[0].id);
      }
    } else if (wallets.length === 0) {
      setActiveWalletId(null);
    }
  }, [wallets, activeWalletId]);

  // Effect: Load transactions
  useEffect(() => {
    if (activeWalletId && activeWalletId !== 'add_card_placeholder') {
      api.fetchTransactionsForWallet(activeWalletId);
    }
  }, [activeWalletId]);

  const activeWallet = useMemo(() => wallets.find(w => w.id === activeWalletId) || null, [wallets, activeWalletId]);
  const activeTxns = useMemo(() => activeWallet ? transactions.filter(t => t.walletId === activeWallet.id) : [], [transactions, activeWallet]);
  const netWorth = wallets.reduce((acc, w) => acc + (w.type === 'credit' ? 0 : w.balance), 0);
  const hasWallets = wallets.length > 0;

  // Modal State
  const [modalMode, setModalMode] = useState<'add' | 'spend' | 'settings' | 'create' | 'edit_tx' | null>(null);
  const [activeTx, setActiveTx] = useState<Transaction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Input State
  const [amountInput, setAmountInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [categoryInput, setCategoryInput] = useState('General');
  const [isTransfer, setIsTransfer] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<WalletType>('debit');
  const [initialBalInput, setInitialBalInput] = useState('');

  // Goal State
  const [goals, setGoals] = useState<API.Goal[]>([]);
  const [selectedGoalId, setSelectedGoalId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (activeWalletId && activeWalletId !== 'add_card_placeholder' && modalMode === 'add') {
      API.fetchGoals(Number(activeWalletId)).then(setGoals).catch(console.error);
    }
  }, [activeWalletId, modalMode]);

  // Animation Refs
  // Feature 1: Smooth Scroll Interpolation
  const scrollX = useRef(new Animated.Value(0)).current;
  const pan = useRef(new Animated.ValueXY()).current;
  const cardScale = useRef(new Animated.Value(1)).current;
  const listRef = useRef<FlatList>(null);

  const activeWalletRef = useRef(activeWallet);
  useEffect(() => { activeWalletRef.current = activeWallet; }, [activeWallet]);

  // PanResponder for Vertical Swipes
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 20 && Math.abs(g.dx) < 10,
      onPanResponderGrant: () => {
        triggerHaptic('light');
        Animated.spring(cardScale, { toValue: 0.96, useNativeDriver: true, tension: 100, friction: 10 }).start();
      },
      onPanResponderMove: (_, gestureState) => {
        // Limit vertical movement to prevent going off screen
        const clampedY = Math.max(-200, Math.min(200, gestureState.dy));
        pan.setValue({ x: 0, y: clampedY });
      },
      onPanResponderRelease: (_, g) => {
        Animated.spring(cardScale, { toValue: 1, useNativeDriver: true, tension: 100, friction: 10 }).start();
        const currentWallet = activeWalletRef.current;

        if (currentWallet) {
          if (g.dy > 100) {
            if (currentWallet.isFrozen) {
              triggerHaptic('error');
              Alert.alert("Locked", "Wallet is frozen.");
              Animated.spring(pan, {
                toValue: { x: 0, y: 0 },
                useNativeDriver: true,
                tension: 100,
                friction: 10
              }).start();
            } else {
              triggerHaptic('medium');
              openModal('spend');
            }
          } else if (g.dy < -100) {
            triggerHaptic('medium');
            openModal('add');
          } else {
            Animated.spring(pan, {
              toValue: { x: 0, y: 0 },
              useNativeDriver: true,
              tension: 100,
              friction: 10
            }).start();
          }
        } else {
          Animated.spring(pan, {
            toValue: { x: 0, y: 0 },
            useNativeDriver: true,
            tension: 100,
            friction: 10
          }).start();
        }
      }
    })
  ).current;

  const openModal = (mode: 'add' | 'spend' | 'settings' | 'create' | 'edit_tx') => {
    setModalMode(mode);
    setAmountInput('');
    setDescInput('');
    setCategoryInput('General');
    setInitialBalInput('');
    setIsTransfer(false);
    setSelectedGoalId(undefined);
    setGoals([]);

    // Smooth spring animation to reset card position
    Animated.spring(pan, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: true,
      tension: 100,
      friction: 10
    }).start();
  };

  const handleTxSubmit = async () => {
    if (!activeWallet || isSubmitting) return;
    const amount = parseFloat(amountInput);
    if (!amount) return;

    setIsSubmitting(true);
    try {
      if (modalMode === 'add') {
        // Pass selectedGoalId for 'add' transactions (income allocation)
        await api.processTransaction(activeWallet.id, 'add', amount, descInput, categoryInput, undefined, selectedGoalId);
      }
      if (modalMode === 'spend') {
        const type = isTransfer ? 'transfer' : 'spend';
        // Ensure NO goal_id is passed for spend transactions
        await api.processTransaction(activeWallet.id, type, amount, descInput, categoryInput, isTransfer ? targetId : undefined);
      }
      triggerHaptic('success');
      setModalMode(null);
    } catch (e: any) {
      triggerHaptic('error');
      Alert.alert("Error", e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateWallet = async () => {
    if (!newName || isSubmitting) return;
    setIsSubmitting(true);
    const startBal = parseFloat(initialBalInput) || 0;

    try {
      const id = await api.createWallet(newName, newType, startBal);
      if (!id) return;

      setNewName('');
      setInitialBalInput('');
      setModalMode(null);
      setActiveWalletId(id);

      setTimeout(() => {
        if (listRef.current && wallets.length >= 0) {
          listRef.current.scrollToIndex({ index: wallets.length, animated: true });
        }
      }, 300);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 8. Render Item with INTERPOLATION
  const renderCard = useCallback(({ item, index }: { item: Wallet; index: number }) => {
    const isActive = item.id === activeWalletId;
    const isPlaceholder = item.type === 'placeholder';

    // Feature 1: Scale calculation based on scroll position (Smooth, 60fps)
    const inputRange = [
      (index - 1) * width,
      index * width,
      (index + 1) * width,
    ];

    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.92, 1, 0.92],
      extrapolate: 'clamp',
    });

    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.7, 1, 0.7],
      extrapolate: 'clamp',
    });

    if (isPlaceholder) {
      return (
        <View style={{ width, alignItems: 'center', justifyContent: 'center' }}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setModalMode('create')}
            style={[styles.card, styles.placeholderCard]}
          >
            <View style={styles.placeholderContent}>
              <View style={styles.placeholderIconContainer}>
                <Feather name="plus" size={40} color="#94a3b8" />
              </View>
              <Text style={styles.placeholderText}>Add New Wallet</Text>
            </View>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View style={{ width, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          {...(isActive ? panResponder.panHandlers : {})}
          style={[
            styles.card,
            { backgroundColor: item.theme },
            {
              transform: [
                {
                  translateY: isActive
                    ? pan.y.interpolate({
                      inputRange: [-300, 0, 300],
                      outputRange: [-150, 0, 150],
                      extrapolate: 'clamp'
                    })
                    : 0
                },
                { scale: isActive ? Animated.multiply(scale, cardScale) : scale },
                {
                  rotateX: isActive
                    ? pan.y.interpolate({
                      inputRange: [-200, 0, 200],
                      outputRange: ['8deg', '0deg', '-8deg'],
                      extrapolate: 'clamp'
                    })
                    : '0deg'
                }
              ],
              opacity: opacity
            }
          ]}
        >
          <Pressable
            style={{ flex: 1, justifyContent: 'space-between' }}
            onPress={() => {
              if (isActive && !modalMode) {
                triggerHaptic('light');
                router.push({
                  pathname: '/card/[id]',
                  params: { id: item.id }
                });
              }
            }}
          >
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text style={styles.cardType}>{item.type.toUpperCase()}</Text>
              </View>
              <Feather name={item.type === 'credit' ? 'zap' : 'wifi'} size={24} color="rgba(255,255,255,0.7)" />
            </View>
            <View>
              <Text style={styles.cardLabel}>{item.type === 'credit' ? 'Current Due' : 'Available Balance'}</Text>
              <Text style={styles.cardBalance}>{formatINR(item.balance)}</Text>
            </View>
            <View style={styles.cardFooter}>
              <Text style={styles.cardNum}>•••• {item.last4}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {item.isFrozen && (
                  <View style={[styles.frozenTag, { marginRight: 8 }]}>
                    <Feather name="lock" size={12} color="#fff" />
                    <Text style={styles.frozenText}>FROZEN</Text>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.manageBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    openModal('settings');
                  }}
                >
                  <Text style={styles.manageBtnText}>Manage Card</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Pressable>

          {isActive && (
            <View style={styles.cardOverlay} pointerEvents="none">
              <Feather name="chevrons-up" size={24} color="rgba(255,255,255,0.15)" />
              <View style={{ flex: 1 }} />
              <Feather name="chevrons-down" size={24} color="rgba(255,255,255,0.15)" />
            </View>
          )}
        </Animated.View>
      </View>
    );
  }, [activeWalletId, pan.y, cardScale, scrollX]);

  return (
    <View style={styles.container}>
      <StatusBar translucent backgroundColor="transparent" barStyle="dark-content" />

      <View style={styles.safeArea}>

        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerLabel}>NET WORTH</Text>
            <Text style={styles.headerValue}>{formatINR(netWorth)}</Text>
          </View>
          <TouchableOpacity style={styles.profileBtn} onPress={() => router.push('/profile')}>
            <Feather name="user" size={24} color="#374151" />
          </TouchableOpacity>
        </View>

        {!hasWallets && loading ? (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: -60 }}>
            <ActivityIndicator size="large" color="#0f172a" />
            <Text style={{ marginTop: 16, color: '#64748b', fontWeight: '600' }}>Syncing with Bank...</Text>
          </View>
        ) : !hasWallets && error ? (
          <View style={styles.emptyStateContainer}>
            <View style={[styles.emptyStateIcon, { backgroundColor: '#fee2e2' }]}>
              <Feather name="wifi-off" size={48} color="#ef4444" />
            </View>
            <Text style={styles.emptyTitle}>Connection Failed</Text>
            <Text style={[styles.emptyDesc, { color: '#ef4444' }]}>{error.includes('192.168.0.102') ? 'Cannot reach server. Are you on the same WiFi?' : error}</Text>
            <TouchableOpacity style={[styles.emptyCta, { backgroundColor: '#ef4444' }]} onPress={() => api.fetchWallets()}>
              <Text style={styles.emptyCtaText}>Retry Connection</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* FEATURE 1: ANIMATED CAROUSEL */}
            <View style={{ height: CARD_HEIGHT + 20 }}>
              <AnimatedFlatList
                ref={listRef as any}
                data={carouselData}
                renderItem={renderCard as any}
                keyExtractor={(w: any) => w.id}
                horizontal
                showsHorizontalScrollIndicator={false}

                // Improved Swiping Physics
                snapToInterval={width}
                decelerationRate="fast"
                snapToAlignment="center"
                pagingEnabled={false}
                bounces={true}
                overScrollMode="never"
                contentContainerStyle={{ paddingHorizontal: 0 }}

                // Scroll Interpolation
                onScroll={Animated.event(
                  [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                  { useNativeDriver: true }
                )}
                scrollEventThrottle={16} // 60fps updates

                getItemLayout={(data, index) => ({ length: width, offset: width * index, index })}
                initialNumToRender={3}
                maxToRenderPerBatch={3}
                windowSize={5}
                removeClippedSubviews={false}

                onMomentumScrollEnd={e => {
                  const idx = Math.round(e.nativeEvent.contentOffset.x / width);
                  if (idx >= 0 && idx < carouselData.length) {
                    const walletId = carouselData[idx].id;
                    if (walletId !== 'add_card_placeholder' && walletId !== activeWalletId) {
                      setActiveWalletId(walletId);
                      triggerHaptic('light');
                    }
                  }
                }}
              />
            </View>

            {/* INDICATORS */}
            <View style={styles.indicators}>
              {wallets.map((w) => (
                <View key={w.id} style={[styles.dot, w.id === activeWalletId && styles.activeDot]} />
              ))}
            </View>

            {/* TRANSACTION LIST */}
            <View style={styles.listContainer}>
              <Text style={styles.listTitle}>Recent Activity</Text>
              {activeTxns.length === 0 ? (
                <View style={styles.emptyList}>
                  <Feather name="activity" size={24} color="#cbd5e1" />
                  <Text style={styles.emptyListText}>No transactions yet</Text>
                  <Text style={styles.emptyListSub}>Drag the card UP to add, DOWN to spend</Text>
                </View>
              ) : (
                <FlatList
                  data={activeTxns.sort((a, b) => b.timestamp - a.timestamp)}
                  keyExtractor={t => t.id}
                  contentContainerStyle={{ paddingBottom: 100 }}
                  showsVerticalScrollIndicator={false}
                  onEndReached={() => {
                    if (activeWalletId) api.fetchTransactionsForWallet(activeWalletId, true);
                  }}
                  onEndReachedThreshold={0.5}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.txItem}
                      onPress={() => {
                        setActiveTx(item);
                        setAmountInput(item.amount.toString());
                        setDescInput(item.description);
                        setCategoryInput(item.category || 'General');
                        setModalMode('edit_tx');
                        triggerHaptic('light');
                      }}
                    >
                      <View style={[styles.txIcon, { backgroundColor: item.type.includes('credit') || item.type.includes('in') ? '#dcfce7' : '#fee2e2' }]}>
                        <Feather name={item.type.includes('credit') ? 'arrow-down-left' : item.type.includes('transfer') ? 'repeat' : 'shopping-bag'} size={18} color={item.type.includes('credit') || item.type.includes('in') ? '#16a34a' : '#ef4444'} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.txDesc}>{item.description}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.txDate}>{new Date(item.timestamp).toLocaleDateString()}</Text>
                          {item.category && item.category !== 'General' && (
                            <>
                              <Text style={{ color: '#cbd5e1', fontSize: 10 }}>•</Text>
                              <Text style={styles.txCategory}>{item.category}</Text>
                            </>
                          )}
                        </View>
                      </View>
                      <Text style={[styles.txAmount, { color: item.type.includes('credit') || item.type.includes('in') ? '#16a34a' : '#111827' }]}>
                        {item.type.includes('debit') || item.type === 'transfer_out' ? '-' : '+'}{formatINR(item.amount)}
                      </Text>
                    </TouchableOpacity>
                  )}
                />
              )}
            </View>
          </>
        )}



      </View>

      {/* ================= MODALS ================= */}

      <Modal visible={modalMode === 'create'} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>New Wallet</Text>
            <TextInput style={styles.textInput} value={newName} onChangeText={setNewName} placeholder="Wallet Name" autoFocus />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {['debit', 'credit', 'savings', 'cash'].map((t: any) => (
                <TouchableOpacity key={t} style={[styles.typeBadge, newType === t && styles.activeTypeBadge]} onPress={() => setNewType(t)}><Text style={[styles.typeText, newType === t && { color: '#fff' }]}>{t.toUpperCase()}</Text></TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Starting Balance</Text>
            <TextInput style={styles.textInput} value={initialBalInput} onChangeText={setInitialBalInput} placeholder="₹0" keyboardType="numeric" />
            <TouchableOpacity style={[styles.primaryBtn, isSubmitting && { opacity: 0.5 }]} onPress={handleCreateWallet} disabled={isSubmitting}>
              {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Create Wallet</Text>}
            </TouchableOpacity>
            <TouchableOpacity style={{ alignSelf: 'center', marginTop: 15 }} onPress={() => setModalMode(null)}><Text style={{ color: '#6b7280' }}>Cancel</Text></TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ADD MODAL */}
      <Modal visible={modalMode === 'add'} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalMode(null)} />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Add Money</Text><TouchableOpacity onPress={() => setModalMode(null)}><Feather name="x" size={24} color="#374151" /></TouchableOpacity></View>
            <View style={styles.inputWrap}><Text style={styles.currencyPrefix}>₹</Text><TextInput style={styles.amountInput} value={amountInput} onChangeText={setAmountInput} keyboardType="numeric" placeholder="0" autoFocus /></View>

            {/* GOAL SELECTOR */}
            {goals.length > 0 && (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.categoryLabel}>Assign to Goal (Optional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                  {goals.map(g => (
                    <TouchableOpacity
                      key={g.id}
                      style={[
                        styles.categoryChip,
                        selectedGoalId === g.id && { backgroundColor: COLORS.primary, borderColor: COLORS.primary }
                      ]}
                      onPress={() => setSelectedGoalId(selectedGoalId === g.id ? undefined : g.id)}
                    >
                      <Feather name="target" size={16} color={selectedGoalId === g.id ? '#fff' : COLORS.textSecondary} />
                      <Text style={[
                        styles.categoryChipText,
                        selectedGoalId === g.id && { color: '#fff', fontWeight: '700' }
                      ]}>
                        {g.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <TextInput style={styles.textInput} value={descInput} onChangeText={setDescInput} placeholder="Source (e.g. Salary)" />
            <TouchableOpacity style={[styles.primaryBtn, isSubmitting && { opacity: 0.5 }]} onPress={handleTxSubmit} disabled={isSubmitting}>
              {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Add Balance</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* SPEND MODAL */}
      <Modal visible={modalMode === 'spend'} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalMode(null)} />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Send Money</Text><TouchableOpacity onPress={() => setModalMode(null)}><Feather name="chevron-down" size={24} color="#374151" /></TouchableOpacity></View>

            <View style={styles.tabContainer}>
              <TouchableOpacity style={[styles.tab, !isTransfer && styles.activeTab]} onPress={() => setIsTransfer(false)}><Text style={[styles.tabText, !isTransfer && styles.activeTabText]}>Expense</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.tab, isTransfer && styles.activeTab]} onPress={() => setIsTransfer(true)}><Text style={[styles.tabText, isTransfer && styles.activeTabText]}>Transfer</Text></TouchableOpacity>
            </View>

            <View style={styles.inputWrap}><Text style={styles.currencyPrefix}>₹</Text><TextInput style={styles.amountInput} value={amountInput} onChangeText={setAmountInput} keyboardType="numeric" placeholder="0" autoFocus /></View>

            {isTransfer ? (
              <View style={{ marginBottom: 20 }}>
                <Text style={styles.categoryLabel}>To Wallet</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {wallets.filter(w => w.id !== activeWalletId && w.type !== 'placeholder').map(w => (
                    <TouchableOpacity key={w.id} style={[styles.walletPill, targetId === w.id && styles.activeWalletPill]} onPress={() => setTargetId(w.id)}>
                      <View style={[styles.walletDot, { backgroundColor: w.theme }]} />
                      <Text style={styles.walletPillText}>{w.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : (
              <View style={{ marginBottom: 16 }}>
                <Text style={styles.categoryLabel}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                  {CATEGORIES.map(cat => (
                    <TouchableOpacity
                      key={cat.id}
                      style={[
                        styles.categoryChip,
                        categoryInput === cat.id && { backgroundColor: cat.color, borderColor: cat.color }
                      ]}
                      onPress={() => setCategoryInput(cat.id)}
                    >
                      <Feather
                        name={cat.icon as any}
                        size={16}
                        color={categoryInput === cat.id ? '#fff' : cat.color}
                      />
                      <Text style={[
                        styles.categoryChipText,
                        categoryInput === cat.id && { color: '#fff', fontWeight: '700' }
                      ]}>
                        {cat.id}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <TextInput style={styles.textInput} value={descInput} onChangeText={setDescInput} placeholder={isTransfer ? "Note" : "Description"} />
            <TouchableOpacity style={[styles.primaryBtn, isSubmitting && { opacity: 0.5 }]} onPress={handleTxSubmit} disabled={isSubmitting}>
              {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>Confirm</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={modalMode === 'settings' && !!activeWallet} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Settings</Text><TouchableOpacity onPress={() => setModalMode(null)}><Feather name="chevron-down" size={24} color="#374151" /></TouchableOpacity></View>
            <View style={styles.settingRow}><Text style={styles.settingLabel}>Name</Text><TextInput style={styles.inlineInput} value={activeWallet?.name} onChangeText={t => api.updateWallet(activeWallet!.id, { name: t })} /></View>
            <View style={styles.divider} />
            <View style={styles.settingRow}><Text style={styles.settingLabel}>Freeze</Text><Switch value={activeWallet?.isFrozen} onValueChange={v => api.updateWallet(activeWallet!.id, { isFrozen: v })} /></View>
            <View style={styles.divider} />
            <View style={styles.settingRow}><Text style={styles.settingLabel}>Limit</Text><TextInput style={styles.inlineInput} value={activeWallet?.limit ? activeWallet.limit.toString() : ''} onChangeText={t => api.updateWallet(activeWallet!.id, { limit: parseFloat(t) || null })} keyboardType="numeric" placeholder="None" /></View>
            <View style={styles.divider} />

            {/* COLOR PICKER */}
            <View style={{ marginVertical: 12 }}>
              <Text style={[styles.settingLabel, { marginBottom: 12 }]}>Card Color</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {CARD_COLORS.map(color => (
                  <TouchableOpacity
                    key={color}
                    onPress={() => api.updateWallet(activeWallet!.id, { theme: color })}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: color,
                      borderWidth: activeWallet?.theme === color ? 3 : 0,
                      borderColor: '#cbd5e1',
                      justifyContent: 'center',
                      alignItems: 'center'
                    }}
                  >
                    {activeWallet?.theme === color && <Feather name="check" size={20} color="#fff" />}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.divider} />
            <TouchableOpacity style={styles.dangerBtn} onPress={() => Alert.alert("Delete", "Confirm?", [{ text: "Delete", onPress: () => { api.deleteWallet(activeWallet!.id); setModalMode(null); } }])}>
              <Text style={styles.dangerText}>Delete Wallet</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={modalMode === 'edit_tx'} transparent animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>Edit Transaction</Text><TouchableOpacity onPress={() => setModalMode(null)}><Feather name="x" size={24} color="#374151" /></TouchableOpacity></View>
            <TextInput style={styles.textInput} value={amountInput} onChangeText={setAmountInput} keyboardType="numeric" />
            <View style={{ marginBottom: 16 }}>
              <Text style={styles.categoryLabel}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
                {CATEGORIES.map(cat => (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      categoryInput === cat.id && { backgroundColor: cat.color, borderColor: cat.color }
                    ]}
                    onPress={() => setCategoryInput(cat.id)}
                  >
                    <Feather
                      name={cat.icon as any}
                      size={16}
                      color={categoryInput === cat.id ? '#fff' : cat.color}
                    />
                    <Text style={[
                      styles.categoryChipText,
                      categoryInput === cat.id && { color: '#fff', fontWeight: '700' }
                    ]}>
                      {cat.id}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
            <TextInput style={styles.textInput} value={descInput} onChangeText={setDescInput} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={styles.deleteIconBtn} onPress={() => { api.deleteTransaction(activeTx!.id); setModalMode(null); }}><Feather name="trash-2" size={24} color="#dc2626" /></TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]} onPress={() => { api.updateTransaction(activeTx!.id, parseFloat(amountInput), descInput, categoryInput); setModalMode(null); }}><Text style={styles.btnText}>Save</Text></TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
}

// ==========================================
// STYLES
// ==========================================

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  safeArea: { flex: 1, paddingTop: STATUS_BAR_HEIGHT + 10 },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 20 },
  headerLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, letterSpacing: 1 },
  headerValue: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  profileBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 5 },

  // EMPTY STATE
  emptyStateContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, marginTop: -60 },
  emptyStateIcon: { width: 100, height: 100, borderRadius: 50, backgroundColor: COLORS.surfaceLight, justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  emptyDesc: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  emptyCta: { backgroundColor: COLORS.primary, paddingHorizontal: 32, paddingVertical: 16, borderRadius: 16 },
  emptyCtaText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  card: { width: CARD_WIDTH, height: CARD_HEIGHT, borderRadius: 24, padding: 24, justifyContent: 'space-between', shadowColor: COLORS.text, shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 10, marginHorizontal: SPACING },

  // PLACEHOLDER CARD STYLES
  placeholderCard: {
    backgroundColor: COLORS.surfaceHighlight,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    shadowOpacity: 0,
    elevation: 0,
  },
  placeholderContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  placeholderIconContainer: { width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.border, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  placeholderText: { fontSize: 16, fontWeight: '600', color: COLORS.textMuted },

  cardHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  cardName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cardType: { color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  cardLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginBottom: 4 },
  cardBalance: { color: '#fff', fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardNum: { color: 'rgba(255,255,255,0.8)', fontSize: 14, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', letterSpacing: 2 },
  frozenTag: { backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center' },
  frozenText: { color: '#fff', fontSize: 10, fontWeight: '700', marginLeft: 4 },
  cardOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },

  indicators: { flexDirection: 'row', justifyContent: 'center', marginTop: 16, marginBottom: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#cbd5e1', marginHorizontal: 4 },
  activeDot: { width: 20, backgroundColor: '#1e293b' },

  listContainer: { flex: 1, backgroundColor: COLORS.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, marginTop: 12, paddingHorizontal: 24, paddingTop: 24 },
  listTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 16 },
  emptyList: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyListText: { fontSize: 16, fontWeight: '600', color: COLORS.textSecondary, marginTop: 12 },
  emptyListSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  txItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  txIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  txDesc: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  txDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  txCategory: { fontSize: 11, color: COLORS.textMuted, fontWeight: '500' },
  txAmount: { fontSize: 15, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, marginTop: 40 },

  launcherOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  launcherFabContainer: { position: 'absolute', bottom: 30, width: '100%', alignItems: 'center', justifyContent: 'center', pointerEvents: 'box-none' },
  launcherFab: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 10 },
  launcherItemsContainer: { position: 'absolute', bottom: 30, width: '100%', height: 300, alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' },
  launcherItem: { position: 'absolute', alignItems: 'center' },
  launcherIconBubble: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 5 },
  launcherLabelBadge: { marginTop: 6, backgroundColor: '#0f172a', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  launcherLabelText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  tabContainer: { flexDirection: 'row', backgroundColor: COLORS.surfaceHighlight, padding: 4, borderRadius: 12, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  activeTab: { backgroundColor: COLORS.surface, shadowColor: COLORS.text, shadowOpacity: 0.05, shadowRadius: 2 },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  activeTabText: { color: COLORS.text },
  inputWrap: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
  currencyPrefix: { fontSize: 32, fontWeight: '600', color: COLORS.text, marginRight: 8 },
  amountInput: { fontSize: 48, fontWeight: '800', color: COLORS.text, minWidth: 50 },
  walletPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surfaceHighlight, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: 'transparent' },
  activeWalletPill: { backgroundColor: COLORS.surface, borderColor: COLORS.text },
  walletDot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  walletPillText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  categoryLabel: { fontSize: 13, fontWeight: '600', color: '#64748b', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  categoryScroll: { marginBottom: 4 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
    marginRight: 8
  },
  categoryChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  textInput: { backgroundColor: COLORS.surfaceHighlight, borderRadius: 12, padding: 16, fontSize: 16, color: COLORS.text, marginBottom: 16 },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginTop: 8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  deleteIconBtn: { width: 56, height: 56, backgroundColor: '#fee2e2', borderRadius: 16, justifyContent: 'center', alignItems: 'center' },

  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  settingLabel: { fontSize: 16, fontWeight: '600', color: '#1e293b' },
  inlineInput: { backgroundColor: '#f1f5f9', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, fontSize: 16, textAlign: 'right', minWidth: 100 },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 8 },
  dangerBtn: { backgroundColor: '#fee2e2', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  dangerText: { color: '#dc2626', fontWeight: '700' },
  typeBadge: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: '#e2e8f0' },
  activeTypeBadge: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  typeText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  label: { fontSize: 12, fontWeight: '600', color: '#64748b', marginBottom: 8, textTransform: 'uppercase' },

  manageBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  manageBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  }
});