import AsyncStorage from '@react-native-async-storage/async-storage';

// ---------------------------------------------------------------------------
// 🔧 NETWORK CONFIGURATION
// ---------------------------------------------------------------------------
// Android Emulator: Use 'http://10.0.2.2:8000/api'
// Physical Device: Use 'http://192.168.x.x:8000/api' (Check your PC's IP)
// iOS Simulator: Use 'http://localhost:8000/api'
// ---------------------------------------------------------------------------

// Using local IP (works with Expo Tunnel mode)
export const API_BASE_URL = 'https://retailers-mighty-receiving-katrina.trycloudflare.com/api';

// --- Types ---
export interface Card {
  id: number;
  wallet_name: string;
  card_type: 'debit' | 'credit' | 'cash' | 'savings';
  card_color: string;
  balance: string;
  spending_limit: string | null;
  is_frozen: boolean;
  created_at: string;
  color?: string; // Backwards compatibility if needed, but we used 'color' in backend
}

// ...

export interface UpdateCardRequest {
  wallet_name?: string;
  card_type?: 'debit' | 'credit' | 'cash' | 'savings';
  spending_limit?: number | null;
  is_frozen?: boolean;
  color?: string;
}

// ...

export async function logout(): Promise<void> {
  await clearAuthToken();
  // Any other cleanup
}

export interface Transaction {
  id: number;
  transaction_type: 'add' | 'spend';
  amount: string;
  description: string;
  created_at: string;
  card_id: number;
  wallet_name: string;
  card_type: 'debit' | 'credit' | 'cash' | 'savings';
  category: string;
}

// Request Data Types
export interface CreateCardRequest {
  wallet_name: string;
  card_type: 'debit' | 'credit' | 'cash' | 'savings';
  spending_limit?: number | null;
}

export interface UpdateCardRequest {
  wallet_name?: string;
  card_type?: 'debit' | 'credit' | 'cash' | 'savings';
  spending_limit?: number | null;
  is_frozen?: boolean;
}

export interface CreateTransactionRequest {
  transaction_type: 'add' | 'spend';
  amount: number;
  description: string;
  category?: string;
  goal_id?: number;
}

export interface InsightCategory {
  category: string;
  total: number;
}

export interface InsightResponse {
  total_spent: number;
  avg_daily: number;
  highest_spend: number;
  top_categories: InsightCategory[];
}

export interface CardInsightCategory {
  id: string;
  name: string;
  total: number;
  count: number;
  status: string;
  color: string;
  icon: string;
}

export interface CardInsightResponse {
  id: string;
  name: string;
  type: string;
  color: string;
  theme: string[];
  budget: {
    limit: number;
    spent: number;
  };
  comparison: {
    lastMonth: number;
    thisMonth: number;
    trend: number;
    dailyThis: number[];
    dailyLast: number[];
    labels: string[];
  };
  heatmap: number[];
  categories: CardInsightCategory[];
  subscriptions: Subscription[];
  suggestions: string[];
}

export interface Subscription {
  id: number;
  name: string;
  amount: string;
  interval: 'weekly' | 'monthly' | 'yearly';
  next_due_date: string | null;
  auto_deduct: boolean;
  icon: string;
  card_id: number;
  goal_id?: number | null;
}

export interface CreateSubscriptionRequest {
  name: string;
  amount: number;
  interval: string;
  icon?: string;
  next_due_date?: string; // YYYY-MM-DD
  goal_id?: number;
}

export interface UpdateSubscriptionRequest {
  name?: string;
  amount?: number;
  interval?: string;
  auto_deduct?: boolean;
  next_due_date?: string;
}

// --- Helpers ---

// Custom error class for authentication failures
export class UnauthorizedError extends Error {
  constructor(message: string = 'Authentication required') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

async function getAuthToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem('authToken');
  } catch (error) {
    console.error('Failed to get auth token:', error);
    return null;
  }
}

export async function clearAuthToken(): Promise<void> {
  try {
    await AsyncStorage.removeItem('authToken');
  } catch (error) {
    console.error('Failed to clear auth token:', error);
  }
}

// Helper to handle timeouts (fetch doesn't have a built-in timeout)
async function fetchWithTimeout(resource: string, options: RequestInit & { timeout?: number } = {}) {
  const { timeout = 15000 } = options; // Increased to 15 seconds

  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);


  try {
    const response = await fetch(resource, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Check your network connection.');
    }
    throw error;
  }
}

async function authenticatedFetch(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const token = await getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const fullUrl = `${API_BASE_URL}${endpoint}`;
  console.log(`📡 [API] ${options.method || 'GET'} ${fullUrl}`);

  try {
    const response = await fetchWithTimeout(fullUrl, {
      ...options,
      headers,
    });

    console.log(`📨 [API] Response Status: ${response.status}`);

    // Handle 401 Unauthorized - clear token and throw specific error
    if (response.status === 401) {
      console.error(`❌ [API] Unauthorized - clearing token`);
      await clearAuthToken();
      throw new UnauthorizedError('Session expired. Please login again.');
    }

    if (!response.ok) {
      const errorClone = response.clone();
      const errorText = await errorClone.text();
      console.error(`❌ [API] Error Body:`, errorText);
    }

    return response;
  } catch (error: any) {
    // Re-throw UnauthorizedError as-is
    if (error instanceof UnauthorizedError) {
      throw error;
    }

    console.error(`❌ [API] Network Error:`, error.message);

    if (error.message.includes('Network request failed') || error.message.includes('fetch')) {
      throw new Error(`Cannot connect to ${API_BASE_URL}. Ensure: 1) Phone is on same WiFi 2) Django running on 0.0.0.0:8000 3) No firewall blocking`);
    }
    throw error;
  }
}

// --- API Methods ---

export async function fetchCards(): Promise<Card[]> {
  const response = await authenticatedFetch('/cards/');

  if (!response.ok) {
    // Safe to read JSON now because authenticatedFetch cloned the stream
    const errorData = await response.json().catch(() => ({ error: 'Unknown Error' }));
    const error = new Error(errorData.detail || errorData.error || 'Failed to fetch cards');
    (error as any).status = response.status;
    throw error;
  }

  return response.json();
}

export async function createCard(data: CreateCardRequest): Promise<Card> {
  const response = await authenticatedFetch('/cards/', {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Failed to create card');
  }

  return response.json();
}

export async function updateCard(cardId: number, data: UpdateCardRequest): Promise<Card> {
  const response = await authenticatedFetch(`/cards/${cardId}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Failed to update card');
  }

  return response.json();
}

export async function deleteCard(cardId: number): Promise<void> {
  const response = await authenticatedFetch(`/cards/${cardId}/`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Failed to delete card');
  }
}

export async function fetchTransactions(cardId: number, limit = 15, offset = 0): Promise<Transaction[]> {
  const response = await authenticatedFetch(`/cards/${cardId}/transactions/?limit=${limit}&offset=${offset}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown Error' }));
    throw new Error(errorData.detail || errorData.error || 'Failed to fetch transactions');
  }

  return response.json();
}

export async function fetchAllTransactions(limit = 15, offset = 0): Promise<Transaction[]> {
  const response = await authenticatedFetch(`/transactions/?limit=${limit}&offset=${offset}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Unknown Error' }));
    throw new Error(errorData.detail || errorData.error || 'Failed to fetch transactions');
  }

  return response.json();
}

export async function createTransaction(cardId: number, data: CreateTransactionRequest): Promise<Transaction> {
  const response = await authenticatedFetch(`/cards/${cardId}/transactions/`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Transaction failed');
  }

  return response.json();
}

export async function updateTransaction(cardId: number, transactionId: number, data: { amount?: number; description?: string; category?: string }): Promise<Transaction> {
  const response = await authenticatedFetch(`/cards/${cardId}/transactions/${transactionId}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Failed to update transaction');
  }

  return response.json();
}

export async function deleteTransaction(cardId: number, transactionId: number): Promise<void> {
  const response = await authenticatedFetch(`/cards/${cardId}/transactions/${transactionId}/`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || errorData.error || 'Failed to delete transaction');
  }
}

export async function fetchInsights(range: 'week' | 'month'): Promise<InsightResponse> {
  const response = await authenticatedFetch(`/insights/?range=${range}`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'Failed to fetch insights');
  }

  return response.json();
}


export interface Goal {
  id: number;
  name: string;
  target_amount: string;
  current_amount: string;
  created_at: string;
  card_id: number;
}

export interface CreateGoalRequest {
  name: string;
  target_amount: number;
}

export interface UpdateGoalRequest {
  name?: string;
  target_amount?: number;
  current_amount?: number;
}

// ... (existing helper function calls)

// --- GOAL Methods ---

export async function fetchGoals(cardId: number): Promise<Goal[]> {
  const response = await authenticatedFetch(`/cards/${cardId}/goals/`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to fetch goals");
  }

  return response.json();
}

export async function createGoal(cardId: number, data: CreateGoalRequest): Promise<Goal> {
  const response = await authenticatedFetch(`/cards/${cardId}/goals/`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to create goal");
  }

  return response.json();
}

export async function updateGoal(goalId: number, data: UpdateGoalRequest): Promise<Goal> {
  const response = await authenticatedFetch(`/goals/${goalId}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to update goal");
  }

  return response.json();
}

export async function deleteGoal(goalId: number): Promise<void> {
  const response = await authenticatedFetch(`/goals/${goalId}/`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to delete goal");
  }
}

export async function fetchCardInsights(cardId: number): Promise<CardInsightResponse> {
  const response = await authenticatedFetch(`/cards/${cardId}/insights/`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to fetch card insights");
  }

  return response.json();
}



// --- SUBSCRIPTION Methods ---

export async function fetchSubscriptions(cardId: number): Promise<Subscription[]> {
  const response = await authenticatedFetch(`/cards/${cardId}/subscriptions/`);

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to fetch subscriptions");
  }

  return response.json();
}

export async function createSubscription(cardId: number, data: CreateSubscriptionRequest): Promise<Subscription> {
  const response = await authenticatedFetch(`/cards/${cardId}/subscriptions/`, {
    method: 'POST',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to create subscription");
  }

  return response.json();
}

export async function updateSubscription(subId: number, data: UpdateSubscriptionRequest): Promise<Subscription> {
  const response = await authenticatedFetch(`/subscriptions/${subId}/`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to update subscription");
  }

  return response.json();
}

export async function deleteSubscription(subId: number): Promise<void> {
  const response = await authenticatedFetch(`/subscriptions/${subId}/`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "Failed to delete subscription");
  }
}
