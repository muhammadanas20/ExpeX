import AsyncStorage from '@react-native-async-storage/async-storage';

const EXPENSES_KEY = '@expensex_expenses';
const SETTINGS_KEY = '@expensex_settings';

let uuidCounter = 0;
const generateId = () => {
  uuidCounter += 1;
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `exp_${timestamp}_${random}_${uuidCounter}`;
};

export const getExpenses = async () => {
  try {
    const data = await AsyncStorage.getItem(EXPENSES_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

const listeners = new Set();

export const subscribeExpensesChange = (callback) => {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
};

const notifyListeners = () => {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch (e) {
      console.log('Error notifying expense listener:', e);
    }
  });
};

export const saveExpenses = async (expenses) => {
  try {
    await AsyncStorage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
    notifyListeners();
    return true;
  } catch {
    return false;
  }
};

export const addExpense = async (expense) => {
  const expenses = await getExpenses();
  const newExpense = {
    id: generateId(),
    title: expense.title,
    amount: parseFloat(expense.amount) || 0,
    category: expense.category || 'Other',
    date: expense.date || new Date().toISOString(),
    createdAt: new Date().toISOString(),
    note: expense.note || '',
  };
  expenses.unshift(newExpense);
  await saveExpenses(expenses);
  return newExpense;
};

export const updateExpense = async (id, updates) => {
  const expenses = await getExpenses();
  const index = expenses.findIndex((e) => e.id === id);
  if (index !== -1) {
    expenses[index] = { ...expenses[index], ...updates };
    await saveExpenses(expenses);
    return expenses[index];
  }
  return null;
};

export const deleteExpense = async (id) => {
  const expenses = await getExpenses();
  const filtered = expenses.filter((e) => e.id !== id);
  if (filtered.length !== expenses.length) {
    await saveExpenses(filtered);
    return true;
  }
  return false;
};

export const getStats = async () => {
  const expenses = await getExpenses();
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const allTimeTotal = expenses.reduce((sum, e) => sum + e.amount, 0);

  const monthlyExpenses = expenses.filter((e) => {
    const d = new Date(e.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });
  const monthlyTotal = monthlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  const yearlyExpenses = expenses.filter((e) => {
    const d = new Date(e.date);
    return d.getFullYear() === currentYear;
  });
  const yearlyTotal = yearlyExpenses.reduce((sum, e) => sum + e.amount, 0);

  const todayExpenses = expenses.filter((e) => {
    const d = new Date(e.date);
    const today = new Date();
    return (
      d.getDate() === today.getDate() &&
      d.getMonth() === today.getMonth() &&
      d.getFullYear() === today.getFullYear()
    );
  });
  const todayTotal = todayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const categoryTotals = {};
  expenses.forEach((e) => {
    categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
  });

  const recentExpenses = expenses.slice(0, 5);

  return {
    allTimeTotal,
    monthlyTotal,
    yearlyTotal,
    todayTotal,
    monthlyCount: monthlyExpenses.length,
    totalCount: expenses.length,
    categoryTotals,
    recentExpenses,
    allExpenses: expenses,
  };
};

export const getMonthlyChartData = async () => {
  const expenses = await getExpenses();
  const months = [];
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthExpenses = expenses.filter((e) => {
      const ed = new Date(e.date);
      return ed.getMonth() === d.getMonth() && ed.getFullYear() === d.getFullYear();
    });
    const total = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
    months.push({
      month: d.toLocaleString('en-US', { month: 'short' }),
      total,
      count: monthExpenses.length,
    });
  }
  return months;
};

export const clearAllExpenses = async () => {
  try {
    await AsyncStorage.removeItem(EXPENSES_KEY);
    notifyListeners();
    return true;
  } catch {
    return false;
  }
};
