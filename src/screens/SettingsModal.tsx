import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FinanceState } from '../types';
import { FullScreenSheet } from '../components/FullScreenSheet';
import { ScalePressable } from '../components/ScalePressable';
import { ZarkiMascot } from '../components/ZarkiMascot';
import { theme } from '../theme/colors';

const CURRENCY_OPTIONS = ['PHP', 'USD', 'SGD', 'EUR', 'JPY', 'GBP', 'AUD'];

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  state: FinanceState;
  onUpdateProfile: (updates: { preferredName?: string; preferredCurrency?: string }) => void;
  onToggleArchiveAccount: (accountId: string) => void;
  onImportData: (imported: Partial<FinanceState>) => void;
  onResetAllData: () => Promise<void>;
}

/** Profile, currency, backup export/import, archived accounts, and data reset screen. */
export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  state,
  onUpdateProfile,
  onToggleArchiveAccount,
  onImportData,
  onResetAllData,
}) => {
  const [nameInput, setNameInput] = useState(state.preferredName || '');
  const [currencyInput, setCurrencyInput] = useState(state.preferredCurrency || 'PHP');
  const [savedBanner, setSavedBanner] = useState(false);
  const [showImportBox, setShowImportBox] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setNameInput(state.preferredName || '');
      setCurrencyInput(state.preferredCurrency || 'PHP');
      setSavedBanner(false);
      setShowImportBox(false);
      setImportText('');
      setImportError(null);
    }
  }, [visible, state.preferredName, state.preferredCurrency]);

  const archivedAccounts = useMemo(
    () => state.accounts.filter(a => Boolean(a.archivedAt)),
    [state.accounts]
  );

  const handleSaveProfile = () => {
    onUpdateProfile({
      preferredName: nameInput.trim(),
      preferredCurrency: currencyInput,
    });
    setSavedBanner(true);
  };

  const handleExportBackup = async () => {
    try {
      const payload = JSON.stringify(state, null, 2);
      await Share.share({
        title: 'Zarki Backup',
        message: payload,
      });
    } catch {
      Alert.alert('Export Failed', 'Could not open the share sheet on this device.');
    }
  };

  const handleImportBackup = () => {
    const raw = importText.trim();
    if (!raw) {
      setImportError('Paste a Zarki JSON backup first.');
      return;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<FinanceState>;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
        setImportError('Invalid backup format: expected accounts and transactions arrays.');
        return;
      }
      setImportError(null);
      Alert.alert(
        'Restore Backup',
        `Restore ${parsed.accounts.length} account(s) and ${parsed.transactions.length} transaction(s)? Current data will be replaced.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: () => {
              onImportData(parsed);
              setShowImportBox(false);
              setImportText('');
              setSavedBanner(true);
            },
          },
        ]
      );
    } catch {
      setImportError('Could not parse JSON. Make sure you pasted the full backup.');
    }
  };

  const handleConfirmReset = () => {
    Alert.alert(
      'Reset All Data',
      'Delete all accounts, transactions, budgets, goals, and notes? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: async () => {
            await onResetAllData();
            onClose();
          },
        },
      ]
    );
  };

  return (
    <FullScreenSheet visible={visible} title="Settings" onClose={onClose}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Profile & Currency */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Profile</Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Display Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor={theme.placeholder}
              value={nameInput}
              onChangeText={val => {
                setNameInput(val);
                setSavedBanner(false);
              }}
              returnKeyType="done"
              accessibilityLabel="Display name"
            />

            <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Currency</Text>
            <View style={styles.chipGrid}>
              {CURRENCY_OPTIONS.map(code => {
                const active = currencyInput === code;
                return (
                  <Pressable
                    key={code}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => {
                      setCurrencyInput(code);
                      setSavedBanner(false);
                    }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{code}</Text>
                  </Pressable>
                );
              })}
            </View>

            <ScalePressable
              pressScale={0.97}
              accessibilityRole="button"
              style={styles.primaryBtn}
              onPress={handleSaveProfile}
            >
              <Text style={styles.primaryBtnText}>
                {savedBanner ? 'Saved' : 'Save Settings'}
              </Text>
            </ScalePressable>
          </View>
        </View>

        {/* Archived Accounts */}
        {archivedAccounts.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>Archived Accounts</Text>
            <View style={styles.groupCard}>
              {archivedAccounts.map((acc, idx) => (
                <View
                  key={acc.id}
                  style={[
                    styles.groupRow,
                    idx < archivedAccounts.length - 1 && styles.rowDivider,
                  ]}
                >
                  <View style={styles.archivedLeft}>
                    <View style={[styles.dot, { backgroundColor: acc.color }]} />
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {acc.name}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    style={styles.unarchiveBtn}
                    onPress={() => onToggleArchiveAccount(acc.id)}
                  >
                    <Text style={styles.unarchiveBtnText}>Restore</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Data & Backup */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Data & Backup</Text>
          <View style={styles.groupCard}>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                styles.rowDivider,
                pressed && { backgroundColor: theme.surface2 },
              ]}
              onPress={() => {
                setShowImportBox(prev => !prev);
                setImportError(null);
              }}
            >
              <View style={styles.actionLeft}>
                <Ionicons name="download-outline" size={20} color={theme.primaryLight} />
                <Text style={styles.rowTitle}>Import JSON Backup</Text>
              </View>
              <Ionicons
                name={showImportBox ? 'chevron-down' : 'chevron-forward'}
                size={18}
                color={theme.textSecondary}
              />
            </Pressable>

            {showImportBox && (
              <View style={[styles.importBox, styles.rowDivider]}>
                <TextInput
                  style={styles.importInput}
                  placeholder="Paste exported Zarki JSON backup here..."
                  placeholderTextColor={theme.placeholder}
                  multiline
                  value={importText}
                  onChangeText={val => {
                    setImportText(val);
                    if (importError) setImportError(null);
                  }}
                  accessibilityLabel="JSON backup input"
                />
                {importError ? <Text style={styles.importError}>{importError}</Text> : null}
                <ScalePressable
                  pressScale={0.97}
                  style={styles.importBtn}
                  onPress={handleImportBackup}
                >
                  <Text style={styles.importBtnText}>Restore Backup</Text>
                </ScalePressable>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                styles.rowDivider,
                pressed && { backgroundColor: theme.surface2 },
              ]}
              onPress={handleExportBackup}
            >
              <View style={styles.actionLeft}>
                <Ionicons name="share-outline" size={20} color={theme.primaryLight} />
                <Text style={styles.rowTitle}>Export JSON Backup</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                styles.rowDivider,
                pressed && { backgroundColor: theme.surface2 },
              ]}
              onPress={() => {
                setShowImportBox(prev => !prev);
                setImportError(null);
              }}
            >
              <View style={styles.actionLeft}>
                <Ionicons name="download-outline" size={20} color={theme.primaryLight} />
                <Text style={styles.rowTitle}>Import JSON Backup</Text>
              </View>
              <Ionicons
                name={showImportBox ? 'chevron-down' : 'chevron-forward'}
                size={18}
                color={theme.textSecondary}
              />
            </Pressable>

            {showImportBox && (
              <View style={[styles.importBox, styles.rowDivider]}>
                <TextInput
                  style={styles.importInput}
                  placeholder="Paste exported Zarki JSON backup here..."
                  placeholderTextColor={theme.placeholder}
                  multiline
                  value={importText}
                  onChangeText={val => {
                    setImportText(val);
                    if (importError) setImportError(null);
                  }}
                  accessibilityLabel="JSON backup input"
                />
                {importError ? <Text style={styles.importError}>{importError}</Text> : null}
                <ScalePressable
                  pressScale={0.97}
                  style={styles.importBtn}
                  onPress={handleImportBackup}
                >
                  <Text style={styles.importBtnText}>Restore Backup</Text>
                </ScalePressable>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.actionRow,
                pressed && { backgroundColor: theme.surface2 },
              ]}
              onPress={handleConfirmReset}
            >
              <View style={styles.actionLeft}>
                <Ionicons name="trash-outline" size={20} color={theme.dangerText} />
                <Text style={styles.dangerTitle}>Reset All Data</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.brandFooter}>
          <ZarkiMascot size={44} />
          <Text style={styles.brandTitle}>Zarki</Text>
          <Text style={styles.brandSub}>Offline-first personal finance journal</Text>
        </View>
      </ScrollView>
    </FullScreenSheet>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },
  card: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
  },
  fieldLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.surface2,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    color: theme.text,
    fontSize: 15,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  chipActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  chipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  primaryBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 14,
    backgroundColor: theme.primaryPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  groupCard: {
    backgroundColor: theme.surface1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 56,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 56,
  },
  rowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.divider,
  },
  archivedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 10,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowTitle: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
  },
  dangerTitle: {
    color: theme.dangerText,
    fontSize: 15,
    fontWeight: '700',
  },
  unarchiveBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: theme.surface2,
    justifyContent: 'center',
  },
  unarchiveBtnText: {
    color: theme.primaryLight,
    fontSize: 13,
    fontWeight: '700',
  },
  importBox: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  importInput: {
    backgroundColor: theme.surface2,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 92,
    maxHeight: 160,
    color: theme.text,
    fontSize: 12,
    textAlignVertical: 'top',
  },
  importError: {
    color: theme.dangerText,
    fontSize: 12,
    fontWeight: '600',
  },
  importBtn: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: theme.primaryPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  brandFooter: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 12,
    gap: 4,
  },
  brandTitle: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },
  brandSub: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
});
