import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFinanceStore } from './src/store/useFinanceStore';
import { WalletScreen } from './src/screens/WalletScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { AddTransactionModal } from './src/screens/AddTransactionModal';
import { ChatScreen } from './src/screens/ChatScreen';
import { SettingsModal } from './src/screens/SettingsModal';
import { ScalePressable } from './src/components/ScalePressable';
import { Text } from './src/components/Typography';
import { ZarkiMascot } from './src/components/ZarkiMascot';
import { ThemeColors } from './src/theme/colors';
import { ThemeProvider, useTheme, useThemedStyles } from './src/theme/ThemeContext';
import { APP_FONTS } from './src/theme/fonts';
import { Transaction } from './src/types';

type Tab = 'wallet' | 'history' | 'plan';
const TAB_ORDER: Tab[] = ['wallet', 'history', 'plan'];

function AppContent() {
  const {
    state,
    isLoaded,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addTransactionsBatch,
    addAccount,
    updateAccountBalance,
    updateAccount,
    deleteAccount,
    archiveAccount,
    setCategoryBudget,
    deleteCategoryBudget,
    addGoal,
    updateGoal,
    deleteGoal,
    contributeToGoal,
    addDebtReceivable,
    deleteDebt,
    toggleDebtSettled,
    addRecurring,
    deleteRecurring,
    toggleRecurringActive,
    logRecurringNow,
    addInstallment,
    incrementInstallmentTerm,
    deleteInstallment,
    addShoppingItem,
    toggleShoppingItem,
    addWarranty,
    saveNote,
    addCategory,
    deleteCategory,
    updateCategoryClassification,
    updateBudgetRuleConfig,
    updateProfile,
    updateFxRates,
    toggleBalanceHidden,
    updateThemeMode,
    importFinanceData,
    resetAllData,
  } = useFinanceStore();

  return (
    <ThemeProvider
      themeMode={state.themeMode || 'system'}
      onChangeThemeMode={updateThemeMode}
    >
      <AppShell
        state={state}
        isLoaded={isLoaded}
        addTransaction={addTransaction}
        updateTransaction={updateTransaction}
        deleteTransaction={deleteTransaction}
        addTransactionsBatch={addTransactionsBatch}
        addAccount={addAccount}
        updateAccountBalance={updateAccountBalance}
        updateAccount={updateAccount}
        deleteAccount={deleteAccount}
        archiveAccount={archiveAccount}
        setCategoryBudget={setCategoryBudget}
        deleteCategoryBudget={deleteCategoryBudget}
        addGoal={addGoal}
        updateGoal={updateGoal}
        deleteGoal={deleteGoal}
        contributeToGoal={contributeToGoal}
        addDebtReceivable={addDebtReceivable}
        deleteDebt={deleteDebt}
        toggleDebtSettled={toggleDebtSettled}
        addRecurring={addRecurring}
        deleteRecurring={deleteRecurring}
        toggleRecurringActive={toggleRecurringActive}
        logRecurringNow={logRecurringNow}
        addInstallment={addInstallment}
        incrementInstallmentTerm={incrementInstallmentTerm}
        deleteInstallment={deleteInstallment}
        addShoppingItem={addShoppingItem}
        toggleShoppingItem={toggleShoppingItem}
        addWarranty={addWarranty}
        saveNote={saveNote}
        addCategory={addCategory}
        deleteCategory={deleteCategory}
        updateCategoryClassification={updateCategoryClassification}
        updateBudgetRuleConfig={updateBudgetRuleConfig}
        updateProfile={updateProfile}
        updateFxRates={updateFxRates}
        toggleBalanceHidden={toggleBalanceHidden}
        importFinanceData={importFinanceData}
        resetAllData={resetAllData}
      />
    </ThemeProvider>
  );
}

type FinanceStoreHook = ReturnType<typeof useFinanceStore>;

function AppShell({
  state,
  isLoaded,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  addTransactionsBatch,
  addAccount,
  updateAccountBalance,
  updateAccount,
  deleteAccount,
  archiveAccount,
  setCategoryBudget,
  deleteCategoryBudget,
  addGoal,
  updateGoal,
  deleteGoal,
  contributeToGoal,
  addDebtReceivable,
  deleteDebt,
  toggleDebtSettled,
  addRecurring,
  deleteRecurring,
  toggleRecurringActive,
  logRecurringNow,
  addInstallment,
  incrementInstallmentTerm,
  deleteInstallment,
  addShoppingItem,
  toggleShoppingItem,
  addWarranty,
  saveNote,
  addCategory,
  deleteCategory,
  updateCategoryClassification,
  updateBudgetRuleConfig,
  updateProfile,
  updateFxRates,
  toggleBalanceHidden,
  importFinanceData,
  resetAllData,
}: Omit<FinanceStoreHook, 'updateThemeMode'>) {
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const [activeTab, setActiveTab] = useState<Tab>('wallet');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [modalInitialType, setModalInitialType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [modalInitialAmount, setModalInitialAmount] = useState<number | undefined>(undefined);
  const [tabShellWidth, setTabShellWidth] = useState(0);
  const reduceMotionRef = useRef(false);
  const hasMountedTabRef = useRef(false);
  const tabPillX = useRef(new Animated.Value(0)).current;
  const tabTransition = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  const tabSlotWidth = tabShellWidth > 16 ? (tabShellWidth - 16) / TAB_ORDER.length : 0;

  useEffect(() => {
    if (tabSlotWidth <= 0) return;
    const targetX = TAB_ORDER.indexOf(activeTab) * tabSlotWidth;
    if (reduceMotionRef.current) {
      tabPillX.setValue(targetX);
      return;
    }
    Animated.spring(tabPillX, {
      toValue: targetX,
      speed: 24,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  }, [activeTab, tabSlotWidth, tabPillX]);

  useEffect(() => {
    if (!hasMountedTabRef.current) {
      hasMountedTabRef.current = true;
      return;
    }
    if (reduceMotionRef.current) {
      tabTransition.setValue(1);
      return;
    }
    tabTransition.setValue(0);
    Animated.timing(tabTransition, {
      toValue: 1,
      duration: 170,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeTab, tabTransition]);

  const tabOpacity = tabTransition.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1],
  });
  const tabTranslateY = tabTransition.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });

  // Calculate safe insets for Android status bar and gesture navigation bar
  const androidStatusBarHeight = RNStatusBar.currentHeight || 28;
  const topInset = Platform.OS === 'android' ? Math.max(insets.top, androidStatusBarHeight) : insets.top;
  const bottomInset = Platform.OS === 'android' ? Math.max(insets.bottom, 16) : Math.max(insets.bottom, 24);

  if (!isLoaded || (!fontsLoaded && !fontError)) {
    return (
      <View style={[styles.container, styles.center, styles.loadingWrap]}>
        <ZarkiMascot size={88} animated />
        <Text style={styles.loadingText}>Loading Zarki...</Text>
      </View>
    );
  }

  const handleOpenAdd = (type: 'expense' | 'income' | 'transfer' = 'expense', amount?: number) => {
    setEditingTransaction(null);
    setModalInitialType(type);
    setModalInitialAmount(amount);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    setModalInitialType(tx.type);
    setModalInitialAmount(tx.amount);
    setIsModalOpen(true);
  };

  return (
    <View style={styles.container}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Top Header with Safe Top Padding to prevent status bar overlap */}
      <View style={[styles.header, { paddingTop: topInset + 6 }]}>
        <ScalePressable
          pressScale={0.96}
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          style={styles.headerLeft}
          onPress={() => setIsSettingsOpen(true)}
        >
          <View style={styles.avatarPill}>
            {state.preferredName ? (
              <Text style={styles.avatarInitial}>
                {state.preferredName[0].toUpperCase()}
              </Text>
            ) : (
              <ZarkiMascot size={32} />
            )}
          </View>
          <View>
            <Text style={styles.greetingTitle}>Hi, {state.preferredName || 'there'}</Text>
            <Text style={styles.greetingSub}>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' })}</Text>
          </View>
        </ScalePressable>

        <View style={styles.headerRight}>
          <ScalePressable
            pressScale={0.9}
            accessibilityRole="button"
            accessibilityLabel="Open AI Chat"
            style={styles.headerIconButton}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: true, radius: 22 }}
            hitSlop={6}
            onPress={() => setIsChatOpen(true)}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={theme.text} />
          </ScalePressable>
        </View>
      </View>

      {/* Main Content View */}
      <Animated.View
        style={[
          styles.contentBody,
          { opacity: tabOpacity, transform: [{ translateY: tabTranslateY }] },
        ]}
      >
        {activeTab === 'wallet' && (
          <WalletScreen
            accounts={state.accounts}
            debts={state.debts}
            transactions={state.transactions}
            currency={state.preferredCurrency}
            fxRates={state.fxRates}
            isBalanceHidden={Boolean(state.isBalanceHidden)}
            onToggleBalanceHidden={toggleBalanceHidden}
            onOpenAddTransaction={handleOpenAdd}
            onOpenChat={() => setIsChatOpen(true)}
            onUpdateAccountBalance={updateAccountBalance}
            onUpdateAccount={updateAccount}
            onAddAccount={addAccount}
            onDeleteAccount={deleteAccount}
            onArchiveAccount={archiveAccount}
            bottomInset={bottomInset}
          />
        )}
        {activeTab === 'history' && (
          <HistoryScreen
            transactions={state.transactions}
            accounts={state.accounts}
            categories={state.categories}
            currency={state.preferredCurrency}
            bottomInset={bottomInset}
            onPressTransaction={handleOpenEdit}
            onDeleteTransaction={deleteTransaction}
          />
        )}
        {activeTab === 'plan' && (
          <PlanScreen
            budgets={state.budgets}
            goals={state.goals}
            debts={state.debts}
            transactions={state.transactions}
            categories={state.categories}
            accounts={state.accounts}
            recurring={state.recurring}
            installments={state.installments}
            shoppingList={state.shoppingList}
            warranties={state.warranties}
            notes={state.notes}
            budgetRuleConfig={state.budgetRuleConfig}
            currency={state.preferredCurrency}
            bottomInset={bottomInset}
            onSetBudget={setCategoryBudget}
            onDeleteBudget={deleteCategoryBudget}
            onUpdateCategoryClassification={updateCategoryClassification}
            onUpdateBudgetRuleConfig={updateBudgetRuleConfig}
            onAddGoal={addGoal}
            onUpdateGoal={updateGoal}
            onDeleteGoal={deleteGoal}
            onContributeGoal={contributeToGoal}
            onAddDebt={addDebtReceivable}
            onDeleteDebt={deleteDebt}
            onToggleDebt={toggleDebtSettled}
            onAddRecurring={addRecurring}
            onDeleteRecurring={deleteRecurring}
            onToggleRecurring={toggleRecurringActive}
            onLogRecurringNow={logRecurringNow}
            onAddInstallment={addInstallment}
            onIncrementInstallment={incrementInstallmentTerm}
            onDeleteInstallment={deleteInstallment}
            onAddShoppingItem={addShoppingItem}
            onToggleShoppingItem={toggleShoppingItem}
            onAddWarranty={addWarranty}
            onSaveNote={saveNote}
          />
        )}
      </Animated.View>

      {/* Tarsi Floating Bottom Tab Bar Dock with Safe Bottom Padding */}
      <View style={[styles.tabBarFrame, { bottom: bottomInset }]}>
        <View style={styles.tabBarRow}>
          {/* Main Floating Island Shell */}
          <View
            style={styles.tabBarShell}
            onLayout={e => {
              const width = e.nativeEvent.layout.width;
              if (width !== tabShellWidth) setTabShellWidth(width);
            }}
          >
            {tabSlotWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.tabActivePill,
                  { width: tabSlotWidth, transform: [{ translateX: tabPillX }] },
                ]}
              />
            )}

            <ScalePressable
              pressScale={0.94}
              containerStyle={{ flex: 1 }}
              style={[
                styles.tabButton,
                tabSlotWidth === 0 && activeTab === 'wallet' && styles.tabButtonActive,
              ]}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: true }}
              onPress={() => setActiveTab('wallet')}
            >
              <Ionicons
                name={activeTab === 'wallet' ? 'wallet' : 'wallet-outline'}
                size={20}
                color={activeTab === 'wallet' ? theme.text : theme.textSecondary}
              />
              <Text style={[styles.tabLabel, activeTab === 'wallet' && styles.tabLabelActive]}>Wallet</Text>
            </ScalePressable>

            <ScalePressable
              pressScale={0.94}
              containerStyle={{ flex: 1 }}
              style={[
                styles.tabButton,
                tabSlotWidth === 0 && activeTab === 'history' && styles.tabButtonActive,
              ]}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: true }}
              onPress={() => setActiveTab('history')}
            >
              <Ionicons
                name={activeTab === 'history' ? 'receipt' : 'receipt-outline'}
                size={20}
                color={activeTab === 'history' ? theme.text : theme.textSecondary}
              />
              <Text style={[styles.tabLabel, activeTab === 'history' && styles.tabLabelActive]}>History</Text>
            </ScalePressable>

            <ScalePressable
              pressScale={0.94}
              containerStyle={{ flex: 1 }}
              style={[
                styles.tabButton,
                tabSlotWidth === 0 && activeTab === 'plan' && styles.tabButtonActive,
              ]}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: true }}
              onPress={() => setActiveTab('plan')}
            >
              <Ionicons
                name={activeTab === 'plan' ? 'compass' : 'compass-outline'}
                size={20}
                color={activeTab === 'plan' ? theme.text : theme.textSecondary}
              />
              <Text style={[styles.tabLabel, activeTab === 'plan' && styles.tabLabelActive]}>Plan</Text>
            </ScalePressable>
          </View>

          {/* Elevated Circular Plus Action Button */}
          <ScalePressable
            pressScale={0.9}
            style={styles.floatingAddButton}
            android_ripple={{ color: 'rgba(0, 0, 0, 0.16)', borderless: true, radius: 29 }}
            onPress={() => handleOpenAdd('expense')}
          >
            <Ionicons name="add" size={30} color={theme.background} />
          </ScalePressable>
        </View>
      </View>

      {/* Add / Edit Transaction Modal */}
      <AddTransactionModal
        visible={isModalOpen}
        initialType={modalInitialType}
        initialAmount={modalInitialAmount}
        editingTransaction={editingTransaction}
        currency={state.preferredCurrency}
        fxRates={state.fxRates}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTransaction(null);
          setModalInitialAmount(undefined);
        }}
        accounts={state.accounts}
        categories={state.categories}
        onAddTransaction={addTransaction}
        onUpdateTransaction={updateTransaction}
        onDeleteTransaction={deleteTransaction}
        onAddCategory={addCategory}
      />

      {/* Offline AI Chat Assistant Modal */}
      <ChatScreen
        visible={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        state={state}
        onAddTransaction={addTransaction}
        onAddTransactionsBatch={addTransactionsBatch}
      />

      {/* Profile & App Settings Modal */}
      <SettingsModal
        visible={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        state={state}
        onUpdateProfile={updateProfile}
        onUpdateFxRates={updateFxRates}
        onToggleArchiveAccount={archiveAccount}
        onImportData={importFinanceData}
        onResetAllData={resetAllData}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const createStyles = (theme: ThemeColors, isDark: boolean) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  center: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingWrap: {
    gap: 12,
  },
  loadingText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 10,
    backgroundColor: theme.background,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: theme.primaryLight,
    fontSize: 17,
    fontWeight: '800',
  },
  greetingTitle: {
    color: theme.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  greetingSub: {
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentBody: {
    flex: 1,
  },
  // Floating bottom bar dock (Module 2310 CSS)
  tabBarFrame: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    zIndex: 20,
  },
  tabBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tabBarShell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.card,
    borderRadius: 28,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: isDark ? 0.35 : 0.12,
    shadowRadius: 20,
    elevation: isDark ? 16 : 8,
  },
  tabButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabActivePill: {
    position: 'absolute',
    left: 8,
    top: 6,
    bottom: 6,
    borderRadius: 22,
    backgroundColor: theme.primarySoft,
  },
  tabButtonActive: {
    backgroundColor: theme.primarySoft,
  },
  tabLabel: {
    color: theme.textSecondary,
    fontSize: 10,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: theme.text,
  },
  floatingAddButton: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: theme.text,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: isDark ? 0.45 : 0.18,
    shadowRadius: 14,
    elevation: isDark ? 18 : 10,
  },
});
