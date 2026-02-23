import React, { useCallback, useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  Platform,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Colors from "@/constants/colors";
import { formatCurrency } from "@/lib/gst-utils";
import { getDashboardStats } from "@/lib/invoice-storage";

interface DashStats {
  todaySales: number;
  monthlyGST: number;
  totalInvoices: number;
  monthlyInvoiceCount: number;
  pendingPayments: number;
}

function StatCard({
  icon,
  iconColor,
  iconBg,
  label,
  value,
  prefix,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  iconBg: string;
  label: string;
  value: string;
  prefix?: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconWrap, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1}>
        {prefix}
        {value}
      </Text>
    </View>
  );
}

function QuickAction({
  icon,
  label,
  color,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [styles.quickAction, pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
    >
      <View style={[styles.quickIconWrap, { backgroundColor: color + "15" }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
    </Pressable>
  );
}

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [stats, setStats] = useState<DashStats>({
    todaySales: 0,
    monthlyGST: 0,
    totalInvoices: 0,
    monthlyInvoiceCount: 0,
    pendingPayments: 0,
  });
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    const data = await getDashboardStats();
    setStats(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  const monthName = new Date().toLocaleDateString("en-IN", { month: "long" });

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 + webTopInset }]}>
        <View>
          <Text style={styles.headerGreeting}>Harsh Enterprise</Text>
          <Text style={styles.headerSubtitle}>SmartInvoice Dashboard</Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/create");
          }}
          style={({ pressed }) => [styles.newInvoiceBtn, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="add" size={22} color={Colors.white} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        <View style={styles.statsGrid}>
          <StatCard
            icon="trending-up"
            iconColor="#10B981"
            iconBg="#10B98115"
            label="Today's Sales"
            value={formatCurrency(stats.todaySales)}
            prefix={"\u20B9"}
          />
          <StatCard
            icon="receipt-outline"
            iconColor="#6366F1"
            iconBg="#6366F115"
            label={`${monthName} GST`}
            value={formatCurrency(stats.monthlyGST)}
            prefix={"\u20B9"}
          />
          <StatCard
            icon="document-text"
            iconColor="#1B3A5C"
            iconBg="#1B3A5C15"
            label="Total Invoices"
            value={stats.totalInvoices.toString()}
          />
          <StatCard
            icon="time-outline"
            iconColor="#F59E0B"
            iconBg="#F59E0B15"
            label="Pending"
            value={formatCurrency(stats.pendingPayments)}
            prefix={"\u20B9"}
          />
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <QuickAction
            icon="add-circle"
            label="New Invoice"
            color={Colors.accent}
            onPress={() => router.push("/create")}
          />
          <QuickAction
            icon="people"
            label="Customers"
            color="#6366F1"
            onPress={() => router.push("/(tabs)/customers")}
          />
          <QuickAction
            icon="cube"
            label="Products"
            color="#10B981"
            onPress={() => router.push("/(tabs)/products")}
          />
          <QuickAction
            icon="bar-chart"
            label="GST Reports"
            color="#F59E0B"
            onPress={() => router.push("/reports")}
          />
          <QuickAction
            icon="download-outline"
            label="Download Bills"
            color="#D4382C"
            onPress={() => router.push("/download-bills")}
          />
        </View>

        <Text style={styles.sectionTitle}>This Month</Text>
        <View style={styles.monthCard}>
          <View style={styles.monthRow}>
            <Text style={styles.monthLabel}>Invoices Created</Text>
            <Text style={styles.monthValue}>{stats.monthlyInvoiceCount}</Text>
          </View>
          <View style={styles.monthDivider} />
          <View style={styles.monthRow}>
            <Text style={styles.monthLabel}>GST Collected</Text>
            <Text style={styles.monthValue}>{"\u20B9"}{formatCurrency(stats.monthlyGST)}</Text>
          </View>
          <View style={styles.monthDivider} />
          <View style={styles.monthRow}>
            <Text style={styles.monthLabel}>Pending Payments</Text>
            <Text style={[styles.monthValue, stats.pendingPayments > 0 && { color: Colors.warning }]}>
              {"\u20B9"}{formatCurrency(stats.pendingPayments)}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    paddingBottom: 22,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerGreeting: {
    fontFamily: "DMSans_700Bold",
    fontSize: 24,
    color: Colors.white,
  },
  headerSubtitle: {
    fontFamily: "DMSans_400Regular",
    fontSize: 13,
    color: "rgba(255,255,255,0.65)",
    marginTop: 2,
  },
  newInvoiceBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.accent,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  scrollContent: {
    padding: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    width: "47.5%",
    flexGrow: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  statIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  statLabel: {
    fontFamily: "DMSans_500Medium",
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  statValue: {
    fontFamily: "DMSans_700Bold",
    fontSize: 18,
    color: Colors.text,
  },
  sectionTitle: {
    fontFamily: "DMSans_700Bold",
    fontSize: 18,
    color: Colors.text,
    marginBottom: 12,
  },
  quickActions: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  quickAction: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
    gap: 12,
  },
  quickIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontFamily: "DMSans_600SemiBold",
    fontSize: 15,
    color: Colors.text,
    flex: 1,
  },
  monthCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  monthRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
  },
  monthDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
  },
  monthLabel: {
    fontFamily: "DMSans_500Medium",
    fontSize: 14,
    color: Colors.textSecondary,
  },
  monthValue: {
    fontFamily: "DMSans_700Bold",
    fontSize: 16,
    color: Colors.text,
  },
});
