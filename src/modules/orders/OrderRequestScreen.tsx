import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { CheckCircle2, FileSpreadsheet, PackagePlus, Send, Truck } from 'lucide-react-native';
import {
  useAppData,
  type EventId,
  type OrderPriority,
  type OrderRequest,
  type OrderStatus,
} from '../../app/state/AppDataContext';
import { buildOrderCsv } from '../../app/state/exportRows';
import { useBuilderTheme } from '../../theme/ThemeProvider';

export function OrderRequestScreen() {
  const { theme } = useBuilderTheme();
  const { events, orderRequests, currentUser, addOrderRequest, updateOrderStatus } = useAppData();
  const [eventId, setEventId] = useState<EventId>('electric_vehicle');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [vendor, setVendor] = useState('');
  const [link, setLink] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [priority, setPriority] = useState<OrderPriority>('medium');
  const [neededBy, setNeededBy] = useState('');
  const [justification, setJustification] = useState('');
  const [message, setMessage] = useState('');

  const privilegedUser = currentUser?.role === 'officer' || currentUser?.role === 'admin';
  const visibleOrders =
    privilegedUser
      ? orderRequests
      : orderRequests.filter((order) => order.requesterId === currentUser?.id);
  const csv = useMemo(() => buildOrderCsv(visibleOrders), [visibleOrders]);

  const submit = () => {
    setMessage('');
    if (!itemName.trim()) {
      setMessage('Add the item name before submitting.');
      return;
    }

    const saved = addOrderRequest({
      eventId,
      itemName,
      quantity,
      vendor,
      link,
      estimatedCost,
      priority,
      neededBy,
      justification,
    });

    if (saved) {
      setMessage('Order request queued for officer review and Sheets export.');
      setItemName('');
      setQuantity('1');
      setVendor('');
      setLink('');
      setEstimatedCost('');
      setNeededBy('');
      setJustification('');
    }
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { backgroundColor: theme.colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Order Requests</Text>
        <Text style={[styles.title, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>Parts requests officers can actually read</Text>
        <Text style={[styles.subtitle, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
          Every request is tied to a member, event, priority, vendor, cost estimate, and justification for a clean purchase queue.
        </Text>
      </View>

      <View style={styles.columns}>
        {!privilegedUser ? (
          <View style={[styles.panel, styles.formPanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <View style={styles.panelHeader}>
              <PackagePlus color={theme.colors.accent} size={21} />
              <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>New Request</Text>
            </View>

            <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Event</Text>
            <View style={styles.chipRow}>
              {events.map((event) => (
                <Chip key={event.id} label={event.shortLabel} active={eventId === event.id} onPress={() => setEventId(event.id)} />
              ))}
            </View>

            <Field label="Item" value={itemName} onChangeText={setItemName} placeholder="Carbon fiber sheet, threaded rod, prop, etc." />
            <View style={styles.twoCol}>
              <Field label="Quantity" value={quantity} onChangeText={setQuantity} placeholder="1" />
              <Field label="Estimated Cost" value={estimatedCost} onChangeText={setEstimatedCost} placeholder="24.99" />
            </View>
            <Field label="Vendor" value={vendor} onChangeText={setVendor} placeholder="Vendor or store" />
            <Field label="Link" value={link} onChangeText={setLink} placeholder="Product URL" />
            <Field label="Needed By" value={neededBy} onChangeText={setNeededBy} placeholder="YYYY-MM-DD" />

            <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Priority</Text>
            <View style={styles.chipRow}>
              {(['low', 'medium', 'high', 'urgent'] as OrderPriority[]).map((level) => (
                <Chip key={level} label={level} active={priority === level} onPress={() => setPriority(level)} />
              ))}
            </View>

            <Field
              label="Justification"
              value={justification}
              onChangeText={setJustification}
              placeholder="What problem does this solve?"
              multiline
            />

            {message ? (
              <Text style={[styles.message, { color: theme.colors.warning, fontFamily: theme.typography.fontFamily }]}>{message}</Text>
            ) : null}

            <Pressable style={[styles.primaryButton, { backgroundColor: theme.colors.accent }]} onPress={submit}>
              <Send color="#08110f" size={17} />
              <Text style={[styles.primaryText, { fontFamily: theme.typography.fontFamily }]}>Submit Request</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.panel, styles.queuePanel, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
          <View style={styles.panelHeader}>
            {privilegedUser ? <Truck color={theme.colors.accent} size={21} /> : <FileSpreadsheet color={theme.colors.accent} size={21} />}
            <Text style={[styles.panelTitle, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
              {privilegedUser ? 'Requested Orders' : 'Your Order Tracker'}
            </Text>
          </View>
          <OrderQueue orders={visibleOrders} canAct={privilegedUser} onStatus={updateOrderStatus} />
          <Text style={[styles.exportLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>Sheets CSV</Text>
          <TextInput
            multiline
            editable={false}
            value={csv}
            style={[
              styles.exportBox,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                fontFamily: theme.typography.monoFamily,
              },
            ]}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function OrderQueue({
  orders,
  canAct,
  onStatus,
}: {
  orders: OrderRequest[];
  canAct: boolean;
  onStatus: (orderId: string, status: OrderStatus) => void;
}) {
  const { theme } = useBuilderTheme();
  if (!orders.length) {
    return (
      <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
        No requests yet. Submitted parts will appear here and in the CSV export.
      </Text>
    );
  }

  return (
    <View style={styles.queueStack}>
      {orders.slice(0, 6).map((order) => (
        <View key={order.id} style={[styles.orderRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <View style={styles.orderTop}>
            <Text style={[styles.orderName, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{order.itemName}</Text>
            <Text style={[styles.priority, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>{order.priority}</Text>
          </View>
          <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
            {order.eventLabel} / {order.requesterName} / qty {order.quantity} / ${order.estimatedCost || '0'} / {order.status}
          </Text>
          {order.vendor || order.neededBy || order.link ? (
            <Text style={[styles.bodyText, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>
              {order.vendor || 'No vendor'} / needed {order.neededBy || 'not specified'} / {order.link || 'no link'}
            </Text>
          ) : null}
          {order.justification ? (
            <Text style={[styles.bodyText, { color: theme.colors.text, fontFamily: theme.typography.fontFamily }]}>{order.justification}</Text>
          ) : null}
          {canAct ? <OrderActions order={order} onStatus={onStatus} /> : null}
        </View>
      ))}
    </View>
  );
}

function OrderActions({ order, onStatus }: { order: OrderRequest; onStatus: (orderId: string, status: OrderStatus) => void }) {
  const { theme } = useBuilderTheme();
  const nextStatus = getNextOrderStatus(order.status);
  if (!nextStatus) {
    return (
      <View style={[styles.statusDone, { borderColor: theme.colors.border, backgroundColor: theme.colors.accentGlow }]}>
        <CheckCircle2 color={theme.colors.accent} size={15} />
        <Text style={[styles.statusDoneText, { color: theme.colors.accent, fontFamily: theme.typography.fontFamily }]}>Received</Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onStatus(order.id, nextStatus.status)}
      style={[styles.actionButton, { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent }]}
    >
      <Text style={[styles.actionText, { fontFamily: theme.typography.fontFamily }]}>{nextStatus.label}</Text>
    </Pressable>
  );
}

function getNextOrderStatus(status: OrderStatus): { status: OrderStatus; label: string } | null {
  if (status === 'draft' || status === 'submitted') return { status: 'approved', label: 'Approve request' };
  if (status === 'approved') return { status: 'ordered', label: 'Mark ordered' };
  if (status === 'ordered') return { status: 'received', label: 'Mark received' };
  return null;
}

function Field({
  label,
  value,
  placeholder,
  onChangeText,
  multiline,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
}) {
  const { theme } = useBuilderTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.colors.textMuted, fontFamily: theme.typography.fontFamily }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={`${theme.colors.textMuted}80`}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily,
          },
        ]}
      />
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { theme } = useBuilderTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.colors.accent : theme.colors.surface,
          borderColor: active ? theme.colors.accent : theme.colors.border,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? '#08110f' : theme.colors.text, fontFamily: theme.typography.fontFamily }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 52,
    paddingBottom: 112,
  },
  header: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  columns: {
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'flex-start',
  },
  panel: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
  },
  formPanel: {
    flexGrow: 1,
    flexBasis: 390,
  },
  queuePanel: {
    flexGrow: 1,
    flexBasis: 470,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '900',
  },
  field: {
    flex: 1,
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 7,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  inputMultiline: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'capitalize',
  },
  message: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryText: {
    color: '#08110f',
    fontSize: 13,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  queueStack: {
    gap: 10,
    marginBottom: 14,
  },
  orderRow: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    gap: 6,
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '900',
  },
  actionButton: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 4,
  },
  actionText: {
    color: '#08110f',
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  statusDone: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDoneText: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  priority: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
  },
  exportLabel: {
    fontSize: 12,
    fontWeight: '900',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  exportBox: {
    minHeight: 210,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 12,
    lineHeight: 18,
  },
});
