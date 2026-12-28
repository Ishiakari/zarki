import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from './ScalePressable';
import { Text, TextInput } from './Typography';
import { FinanceNote, ShoppingItem, WarrantyItem } from '../types';
import { formatCurrency } from '../domain/calculator';
import { getLocalDateString } from '../domain/dateUtils';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

interface PlanListsSectionProps {
  shoppingList: ShoppingItem[];
  warranties: WarrantyItem[];
  notes: FinanceNote[];
  currency: string;
  onAddShoppingItem?: (title: string, cost?: number) => void;
  onToggleShoppingItem?: (id: string) => void;
  onAddWarranty?: (w: Omit<WarrantyItem, 'id'>) => void;
  onSaveNote?: (id: string | null, title: string, content: string) => void;
}

/** Displays shopping checklist, warranty tracker, and personal finance notes. */
export const PlanListsSection: React.FC<PlanListsSectionProps> = ({
  shoppingList,
  warranties,
  notes,
  currency,
  onAddShoppingItem,
  onToggleShoppingItem,
  onAddWarranty,
  onSaveNote,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  // Shopping quick-add state
  const [shopTitle, setShopTitle] = useState('');
  const [shopCost, setShopCost] = useState('');

  // Warranty quick-add state
  const [showWarrantyForm, setShowWarrantyForm] = useState(false);
  const [warrantyItem, setWarrantyItem] = useState('');
  const [warrantyEndDate, setWarrantyEndDate] = useState('');

  // Note editor state
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const handleAddShop = () => {
    const trimmed = shopTitle.trim();
    if (!trimmed) return;
    const cost = parseFloat(shopCost);
    onAddShoppingItem?.(trimmed, !isNaN(cost) && cost > 0 ? cost : undefined);
    setShopTitle('');
    setShopCost('');
  };

  const handleAddWarrantySubmit = () => {
    const item = warrantyItem.trim();
    const endDate = warrantyEndDate.trim();
    if (!item || !endDate) return;
    onAddWarranty?.({
      item,
      purchaseDate: getLocalDateString(),
      warrantyEndDate: endDate,
    });
    setWarrantyItem('');
    setWarrantyEndDate('');
    setShowWarrantyForm(false);
  };

  const handleSaveNoteSubmit = () => {
    const title = noteTitle.trim();
    const content = noteContent.trim();
    if (!title && !content) return;
    onSaveNote?.(editingNoteId, title || 'Untitled Note', content);
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setShowNoteForm(false);
  };

  return (
    <View style={styles.root}>
      {/* Shopping Checklist */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <Ionicons name="cart-outline" size={18} color={theme.primaryLight} />
            <Text style={styles.sectionTitle}>Shopping List</Text>
          </View>
        </View>

        <View style={styles.quickAddRow}>
          <TextInput
            style={[styles.input, { flex: 2 }]}
            placeholder="Item to buy"
            placeholderTextColor={theme.placeholder}
            value={shopTitle}
            onChangeText={setShopTitle}
            accessibilityLabel="Shopping item name"
          />
          <TextInput
            style={[styles.input, { flex: 1 }]}
            placeholder="Est. cost"
            placeholderTextColor={theme.placeholder}
            keyboardType="decimal-pad"
            value={shopCost}
            onChangeText={setShopCost}
            accessibilityLabel="Estimated cost"
          />
          <ScalePressable
            pressScale={0.92}
            accessibilityRole="button"
            accessibilityLabel="Add shopping item"
            style={styles.addIconBtn}
            onPress={handleAddShop}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
          </ScalePressable>
        </View>

        {shoppingList.length === 0 ? (
          <Text style={styles.quietEmptyText}>No planned purchases yet.</Text>
        ) : (
          <View style={styles.groupCard}>
            {shoppingList.map((item, idx) => (
              <Pressable
                key={item.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.isCompleted }}
                style={[
                  styles.listRow,
                  idx < shoppingList.length - 1 && styles.listRowDivider,
                ]}
                onPress={() => onToggleShoppingItem?.(item.id)}
              >
                <Ionicons
                  name={item.isCompleted ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={item.isCompleted ? theme.primaryLight : theme.textSecondary}
                />
                <Text
                  style={[styles.rowTitle, item.isCompleted && styles.strikethrough]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                {typeof item.estimatedCost === 'number' && (
                  <Text style={styles.rowValue}>
                    {formatCurrency(item.estimatedCost, currency)}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Warranties */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <Ionicons name="shield-checkmark-outline" size={18} color={theme.primaryLight} />
            <Text style={styles.sectionTitle}>Warranties</Text>
          </View>
          <ScalePressable
            pressScale={0.94}
            accessibilityRole="button"
            hitSlop={6}
            style={styles.actionPill}
            onPress={() => setShowWarrantyForm(prev => !prev)}
          >
            <Ionicons name={showWarrantyForm ? 'close' : 'add'} size={15} color={theme.primaryLight} />
            <Text style={styles.actionPillText}>
              {showWarrantyForm ? 'Cancel' : 'Add'}
            </Text>
          </ScalePressable>
        </View>

        {showWarrantyForm && (
          <View style={styles.inlineCard}>
            <TextInput
              style={styles.input}
              placeholder="Product name (e.g. Laptop, Fridge)"
              placeholderTextColor={theme.placeholder}
              value={warrantyItem}
              onChangeText={setWarrantyItem}
              accessibilityLabel="Warranty item name"
            />
            <TextInput
              style={[styles.input, { marginTop: 8 }]}
              placeholder="Expires on (YYYY-MM-DD)"
              placeholderTextColor={theme.placeholder}
              value={warrantyEndDate}
              onChangeText={setWarrantyEndDate}
              accessibilityLabel="Warranty expiration date"
            />
            <ScalePressable
              pressScale={0.97}
              accessibilityRole="button"
              style={styles.saveInlineBtn}
              onPress={handleAddWarrantySubmit}
            >
              <Text style={styles.saveInlineBtnText}>Save Warranty</Text>
            </ScalePressable>
          </View>
        )}

        {warranties.length === 0 ? (
          <Text style={styles.quietEmptyText}>No tracked warranties yet.</Text>
        ) : (
          <View style={styles.groupCard}>
            {warranties.map((w, idx) => (
              <View
                key={w.id}
                style={[styles.listRow, idx < warranties.length - 1 && styles.listRowDivider]}
              >
                <Ionicons name="document-text-outline" size={18} color={theme.textSecondary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{w.item}</Text>
                  <Text style={styles.rowSub}>Ends {w.warrantyEndDate}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Financial Notes */}
      <View style={styles.sectionWrap}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleGroup}>
            <Ionicons name="journal-outline" size={18} color={theme.primaryLight} />
            <Text style={styles.sectionTitle}>Notes</Text>
          </View>
          <ScalePressable
            pressScale={0.94}
            accessibilityRole="button"
            hitSlop={6}
            style={styles.actionPill}
            onPress={() => {
              setEditingNoteId(null);
              setNoteTitle('');
              setNoteContent('');
              setShowNoteForm(prev => !prev);
            }}
          >
            <Ionicons name={showNoteForm ? 'close' : 'add'} size={15} color={theme.primaryLight} />
            <Text style={styles.actionPillText}>
              {showNoteForm ? 'Cancel' : 'New Note'}
            </Text>
          </ScalePressable>
        </View>

        {showNoteForm && (
          <View style={styles.inlineCard}>
            <TextInput
              style={styles.input}
              placeholder="Title"
              placeholderTextColor={theme.placeholder}
              value={noteTitle}
              onChangeText={setNoteTitle}
              accessibilityLabel="Note title"
            />
            <TextInput
              style={[styles.input, styles.noteContentInput]}
              placeholder="Write details..."
              placeholderTextColor={theme.placeholder}
              multiline
              value={noteContent}
              onChangeText={setNoteContent}
              accessibilityLabel="Note body"
            />
            <Pressable
              accessibilityRole="button"
              style={styles.saveInlineBtn}
              onPress={handleSaveNoteSubmit}
            >
              <Text style={styles.saveInlineBtnText}>Save Note</Text>
            </Pressable>
          </View>
        )}

        {notes.length === 0 ? (
          <Text style={styles.quietEmptyText}>No notes saved yet.</Text>
        ) : (
          <View style={styles.groupCard}>
            {notes.map((n, idx) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                style={[styles.noteCardRow, idx < notes.length - 1 && styles.listRowDivider]}
                onPress={() => {
                  setEditingNoteId(n.id);
                  setNoteTitle(n.title);
                  setNoteContent(n.content);
                  setShowNoteForm(true);
                }}
              >
                <Text style={styles.rowTitle}>{n.title}</Text>
                {n.content ? (
                  <Text style={styles.rowSub} numberOfLines={2}>
                    {n.content}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  root: {
    gap: 8,
  },
  sectionWrap: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.3,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.primaryLight,
  },
  quickAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  input: {
    backgroundColor: theme.surface1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    color: theme.text,
    fontSize: 14,
  },
  noteContentInput: {
    marginTop: 8,
    minHeight: 84,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  addIconBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: theme.primaryPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCard: {
    backgroundColor: theme.surface1,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
  },
  saveInlineBtn: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: theme.primaryPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveInlineBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  groupCard: {
    backgroundColor: theme.surface1,
    borderRadius: 18,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 52,
    paddingVertical: 10,
  },
  noteCardRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 52,
    justifyContent: 'center',
  },
  listRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.divider,
  },
  rowTitle: {
    flex: 1,
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  rowValue: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  strikethrough: {
    textDecorationLine: 'line-through',
    color: theme.textSecondary,
  },
  quietEmptyText: {
    color: theme.textSecondary,
    fontSize: 13,
    paddingVertical: 6,
  },
});
