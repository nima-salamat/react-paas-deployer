import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, Divider, Grid, IconButton, Paper, Skeleton,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  ToggleButton, ToggleButtonGroup, Tooltip, Typography, alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { motion } from "framer-motion";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import BarChartRoundedIcon from "@mui/icons-material/BarChartRounded";
import DonutLargeRoundedIcon from "@mui/icons-material/DonutLargeRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import TodayOutlinedIcon from "@mui/icons-material/TodayOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

let apiRoot = "https://" + String(import.meta.env.VITE_API_BASE || "");
while (apiRoot.endsWith("/")) apiRoot = apiRoot.slice(0, -1);
const API_ROOT = apiRoot;

const formatMoney = (value, locale) =>
  Number(value || 0).toLocaleString(locale, { maximumFractionDigits: 3 });

const formatDate = (value, options = {}, locale) => {
  if (!value) return "—";
  const isDateOnly = typeof value === "string" && value.length === 10 &&
    value[4] === "-" && value[7] === "-";
  const date = new Date(isDateOnly ? value + "T12:00:00" : value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(locale, options).format(date);
};

const dateKey = (year, month, day) =>
  year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");

function buildCalendarMonths(daily, weekStartsOn) {
  if (!daily.length) return [];

  const byDate = new Map(daily.map((item) => [item.date, item]));
  const ordered = daily
    .map((item) => item.date)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  if (!ordered.length) return [];

  const firstDate = new Date(ordered[0] + "T12:00:00");
  const lastDate = new Date(ordered[ordered.length - 1] + "T12:00:00");
  const cursor = new Date(firstDate.getFullYear(), firstDate.getMonth(), 1, 12);
  const months = [];

  while (cursor <= lastDate) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingDays = (new Date(year, month, 1).getDay() - weekStartsOn + 7) % 7;

    const cells = Array.from({ length: 42 }, (_, index) => {
      const day = index - leadingDays + 1;
      if (day < 1 || day > daysInMonth) {
        return { key: "empty-" + year + "-" + month + "-" + index, empty: true };
      }

      const key = dateKey(year, month, day);
      const item = byDate.get(key);
      return {
        key,
        date: key,
        empty: false,
        inRange: Boolean(item),
        amount: Number(item?.amount || 0),
        transactions: Number(item?.transactions || 0),
      };
    });

    const total = cells.reduce((sum, cell) => sum + (cell.inRange ? cell.amount : 0), 0);
    months.push({
      key: year + "-" + String(month + 1).padStart(2, "0"),
      date: new Date(year, month, 1, 12),
      total,
      cells,
      daysWithActivity: cells.filter((cell) => cell.inRange && cell.amount > 0).length,
      transactions: cells.reduce((sum, cell) => sum + (cell.inRange ? cell.transactions : 0), 0),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return months;
}

function SummaryMetric({ title, value, detail }) {
  return (
    <Stack spacing={0.45} sx={{ minWidth: 0, minHeight: 72, justifyContent: "center", px: { xs: 0.5, md: 1.7 } }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700} noWrap>{title}</Typography>
      <Typography variant="h6" sx={{ fontWeight: 850, fontSize: { xs: "1rem", sm: "1.15rem" }, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere", lineHeight: 1.25 }}>
        {value}
      </Typography>
      {detail ? <Typography variant="caption" color="text.secondary" noWrap>{detail}</Typography> : null}
    </Stack>
  );
}

function CalendarMonth({
  month,
  locale,
  weekDays,
  maxDaily,
  selectedDate,
  onSelect,
  theme,
  t,
}) {
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month.date);

  return (
    <Box sx={{
      position: "relative",
      minWidth: 0,
      p: { xs: 1.35, sm: 1.6, lg: 1.4 },
      border: "1px solid",
      borderColor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.25 : 0.18),
      borderRadius: "14px",
      bgcolor: alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.82 : 0.88),
      backdropFilter: "blur(20px) saturate(1.22)",
      WebkitBackdropFilter: "blur(20px) saturate(1.22)",
      boxShadow: "inset 0 1px 0 " + alpha(theme.palette.common.white, theme.palette.mode === "dark" ? 0.12 : 0.68)
        + ", inset 0 -1px 0 " + alpha(theme.palette.common.black, 0.035)
        + ", 0 9px 26px " + alpha(theme.palette.common.black, theme.palette.mode === "dark" ? 0.16 : 0.055),
      overflow: "hidden",
    }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: { xs: 1.3, lg: 1 } }}>
        <Typography variant="subtitle1" fontWeight={850} sx={{ textTransform: "capitalize" }}>{monthLabel}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={750} sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
          {formatMoney(month.total, locale)}
        </Typography>
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: { xs: 0.45, lg: 0.35 }, mb: 0.6 }}>
        {weekDays.map((label, index) => (
          <Typography key={index} variant="caption" color="text.secondary" textAlign="center" sx={{ fontSize: { xs: 9, sm: 10 }, fontWeight: 750, py: 0.35 }}>
            {label}
          </Typography>
        ))}
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.45 }}>
        {month.cells.map((cell) => {
          if (cell.empty) {
            return <Box key={cell.key} aria-hidden="true" sx={{ aspectRatio: "1 / 1" }} />;
          }

          const isSelected = selectedDate === cell.date;
          const ratio = maxDaily > 0 ? cell.amount / maxDaily : 0;
          const intensity = ratio <= 0.2 ? 0.18 : ratio <= 0.4 ? 0.3 : ratio <= 0.6 ? 0.44 : ratio <= 0.8 ? 0.62 : 0.82;
          const activeBackground = cell.amount > 0
            ? alpha(theme.palette.success.main, intensity)
            : theme.palette.action.hover;
          const label = formatDate(cell.date, { dateStyle: "medium" }, locale) +
            " · " + formatMoney(cell.amount, locale) + " Toman" +
            " · " + t("Transactions") + ": " + cell.transactions;

          if (!cell.inRange) {
            return (
              <Box key={cell.key} aria-hidden="true" sx={{
                aspectRatio: "1 / 1", display: "grid", placeItems: "center",
                borderRadius: "4px", color: "text.disabled", opacity: 0.35,
                fontSize: { xs: 10, sm: 11 }, userSelect: "none",
              }}>
                {new Date(cell.date + "T12:00:00").getDate().toLocaleString(locale)}
              </Box>
            );
          }

          return (
            <Tooltip key={cell.key} title={label} placement="top" arrow>
              <Box
                component="button"
                type="button"
                onClick={() => onSelect(cell.date)}
                aria-label={label}
                aria-pressed={isSelected}
                sx={{
                  appearance: "none", border: "1px solid",
                  borderColor: isSelected ? "primary.main" : cell.amount > 0 ? alpha(theme.palette.success.main, 0.34) : "divider",
                  borderRadius: "4px", aspectRatio: "1 / 1", p: 0,
                  display: "grid", placeItems: "center", minWidth: 0,
                  width: "100%", cursor: "pointer", fontFamily: "inherit",
                  fontSize: { xs: 10, sm: 11, lg: 10 }, fontWeight: isSelected ? 900 : cell.amount > 0 ? 750 : 550,
                  fontVariantNumeric: "tabular-nums", color: "text.primary",
                  bgcolor: activeBackground,
                  boxShadow: isSelected ? "inset 0 0 0 1px " + theme.palette.primary.main : "none",
                  transition: "transform 140ms ease, border-color 140ms ease, background-color 140ms ease",
                  "&:hover": { transform: "translateY(-1px)", borderColor: "primary.main" },
                  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
                }}
              >
                {new Date(cell.date + "T12:00:00").getDate().toLocaleString(locale)}
              </Box>
            </Tooltip>
          );
        })}
      </Box>
    </Box>
  );
}


function UsageChartPanel({ daily, byService, total, locale, theme, t }) {
  const [chartType, setChartType] = useState("daily");
  const maxDaily = Math.max(0, ...daily.map((item) => Number(item.amount || 0)));
  const colors = [
    theme.palette.primary.main,
    theme.palette.info.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.secondary.main,
    theme.palette.error.main,
  ];

  const serviceItems = Array.isArray(byService) ? byService : [];
  const visibleServices = serviceItems.slice(0, 5);
  const remainingServices = serviceItems.slice(5);
  const remainingAmount = remainingServices.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const chartServices = visibleServices.map((item) => ({
    service: item.service || item.service_id || t("Unknown service"),
    amount: Number(item.amount || 0),
    transactions: Number(item.transactions || 0),
  }));
  if (remainingServices.length) {
    chartServices.push({
      service: t("Other services"),
      amount: remainingAmount,
      transactions: remainingServices.reduce((sum, item) => sum + Number(item.transactions || 0), 0),
    });
  }
  const serviceTotal = chartServices.reduce((sum, item) => sum + item.amount, 0);
  const circumference = 2 * Math.PI * 66;
  let currentOffset = 0;
  const segments = chartServices.map((item, index) => {
    const fraction = serviceTotal > 0 ? item.amount / serviceTotal : 0;
    const length = circumference * fraction;
    const segment = {
      ...item,
      color: colors[index % colors.length],
      fraction,
      dashArray: length + " " + (circumference - length),
      dashOffset: -currentOffset,
    };
    currentOffset += length;
    return segment;
  });

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.25 }, borderRadius: "14px", minWidth: 0 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        justifyContent="space-between"
        gap={1.25}
        sx={{ mb: 1.5 }}
      >
        <Box>
          <Typography variant="h6" fontWeight={850}>{t("Spending insights")}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t("Explore daily costs and see which services use your credit.")}
          </Typography>
        </Box>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={chartType}
          aria-label={t("Chart type")}
          onChange={(_, value) => { if (value) setChartType(value); }}
          sx={{
            alignSelf: { xs: "flex-start", sm: "auto" },
            bgcolor: "background.default",
            "& .MuiToggleButton-root": {
              px: { xs: 1.1, sm: 1.45 }, py: 0.7, gap: 0.65,
              borderColor: "divider", fontSize: 12, fontWeight: 800, textTransform: "none",
            },
          }}
        >
          <ToggleButton value="daily" aria-label={t("Daily bar chart")}>
            <BarChartRoundedIcon sx={{ fontSize: 17 }} />
            {t("Daily")}
          </ToggleButton>
          <ToggleButton value="service" aria-label={t("Service donut chart")}>
            <DonutLargeRoundedIcon sx={{ fontSize: 17 }} />
            {t("By service")}
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {chartType === "daily" ? (
        daily.length ? (
          <Box sx={{ position: "relative", minWidth: 0, pt: 1 }}>
            <Box
              aria-hidden="true"
              sx={{
                position: "absolute", inset: "8px 0 27px",
                display: "flex", flexDirection: "column", justifyContent: "space-between",
                pointerEvents: "none",
              }}
            >
              {[0, 1, 2, 3].map((line) => (
                <Box key={line} sx={{ borderTop: "1px dashed", borderColor: "divider", opacity: 0.8 }} />
              ))}
            </Box>
            <Stack
              direction="row" alignItems="stretch" justifyContent="space-between"
              gap={{ xs: 0.2, sm: 0.55 }}
              sx={{ height: { xs: 190, sm: 225 }, position: "relative", zIndex: 1, minWidth: 0 }}
            >
              {daily.map((item, index) => {
                const amount = Number(item.amount || 0);
                const ratio = maxDaily > 0 ? amount / maxDaily : 0;
                const showLabel = daily.length <= 7
                  || (daily.length <= 30 ? index % 5 === 0 : index % 15 === 0)
                  || index === daily.length - 1;
                const dateLabel = formatDate(item.date, { month: "short", day: "numeric" }, locale);
                const tooltip = dateLabel + " · " + formatMoney(amount, locale) + " Toman · "
                  + t("Transactions") + ": " + Number(item.transactions || 0).toLocaleString(locale);

                return (
                  <Tooltip key={item.date} title={tooltip} placement="top" arrow>
                    <Box
                      component="button" type="button" aria-label={tooltip}
                      sx={{
                        flex: 1, minWidth: 0, maxWidth: daily.length <= 7 ? 54 : "none",
                        height: "100%", p: 0, border: 0, bgcolor: "transparent",
                        color: "text.secondary", display: "flex", flexDirection: "column",
                        alignItems: "center", justifyContent: "flex-end", gap: 0.55,
                        cursor: "default",
                        "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2, borderRadius: "5px" },
                      }}
                    >
                      <Box sx={{ flex: 1, width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", minHeight: 0 }}>
                        <Box
                          sx={{
                            width: daily.length <= 7 ? "58%" : "78%", maxWidth: 22,
                            height: (ratio * 100) + "%", minHeight: amount > 0 ? 4 : 0,
                            borderRadius: "5px 5px 2px 2px",
                            bgcolor: amount > 0 ? theme.palette.primary.main : "action.disabledBackground",
                            opacity: amount > 0 ? 0.78 + ratio * 0.22 : 0.5,
                            boxShadow: amount > 0 ? "0 3px 10px " + alpha(theme.palette.primary.main, 0.14) : "none",
                            transition: "height 180ms ease, opacity 180ms ease",
                          }}
                        />
                      </Box>
                      <Typography
                        variant="caption"
                        sx={{
                          height: 17, width: "100%", textAlign: "center", overflow: "hidden",
                          whiteSpace: "nowrap", fontSize: { xs: 8, sm: 9 }, lineHeight: "17px",
                          color: showLabel ? "text.secondary" : "transparent", fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {showLabel ? dateLabel : "·"}
                      </Typography>
                    </Box>
                  </Tooltip>
                );
              })}
            </Stack>
            <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
              <Typography variant="caption" color="text.secondary">{t("Lower spend")}</Typography>
              <Typography variant="caption" color="text.secondary">
                {t("Peak")}: {formatMoney(maxDaily, locale)} Toman
              </Typography>
            </Stack>
          </Box>
        ) : (
          <Box sx={{ py: 5, textAlign: "center" }}>
            <Typography color="text.secondary">{t("No daily usage data for this period.")}</Typography>
          </Box>
        )
      ) : chartServices.length ? (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "minmax(190px, 0.9fr) minmax(0, 1.1fr)" },
            alignItems: "center", gap: { xs: 1.5, sm: 2.5 }, minWidth: 0,
          }}
        >
          <Box sx={{ width: "100%", maxWidth: 250, mx: "auto", position: "relative", aspectRatio: "1 / 1" }}>
            <svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label={t("Runtime charges by service")}>
              <circle cx="100" cy="100" r="66" fill="none" stroke={theme.palette.action.hover} strokeWidth="22" />
              {segments.map((segment) => (
                <Tooltip
                  key={segment.service}
                  title={segment.service + " · " + formatMoney(segment.amount, locale) + " Toman · "
                    + (segment.fraction * 100).toFixed(1) + "% · "
                    + t("Transactions") + ": " + segment.transactions.toLocaleString(locale)}
                  placement="top" arrow
                >
                  <circle
                    cx="100" cy="100" r="66" fill="none" stroke={segment.color} strokeWidth="22"
                    strokeDasharray={segment.dashArray} strokeDashoffset={segment.dashOffset}
                    transform="rotate(-90 100 100)" tabIndex="0"
                    style={{ cursor: "pointer", transition: "opacity 140ms ease" }}
                  />
                </Tooltip>
              ))}
              <text x="100" y="91" textAnchor="middle" fill={theme.palette.text.secondary} fontSize="10">
                {t("Period spend")}
              </text>
              <text x="100" y="111" textAnchor="middle" fill={theme.palette.text.primary} fontSize="15" fontWeight="800">
                {formatMoney(total, locale)}
              </text>
              <text x="100" y="127" textAnchor="middle" fill={theme.palette.text.secondary} fontSize="8">Toman</text>
            </svg>
          </Box>
          <Stack spacing={0.6} sx={{ minWidth: 0 }}>
            {segments.map((segment) => {
              const detail = segment.service + " · " + formatMoney(segment.amount, locale)
                + " Toman · " + (segment.fraction * 100).toFixed(1) + "%";
              return (
                <Tooltip key={segment.service} title={detail} placement="top" arrow>
                  <Stack
                    direction="row" alignItems="center" spacing={1}
                    sx={{
                      minWidth: 0, p: 0.9, borderRadius: "9px", cursor: "default",
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <Box sx={{ width: 9, height: 9, borderRadius: "3px", bgcolor: segment.color, flexShrink: 0 }} />
                    <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 700 }}>
                      {segment.service}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                      {(segment.fraction * 100).toFixed(1)}%
                    </Typography>
                    <Typography variant="body2" fontWeight={850} sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                      {formatMoney(segment.amount, locale)}
                    </Typography>
                  </Stack>
                </Tooltip>
              );
            })}
          </Stack>
        </Box>
      ) : (
        <Box sx={{ py: 5, textAlign: "center" }}>
          <Typography color="text.secondary">{t("No service breakdown is available for this period.")}</Typography>
        </Box>
      )}
    </Paper>
  );
}

export default function UsagePage() {
  const { t, language, isRTL } = useLocale();
  const theme = useTheme();
  const locale = language === "fa" ? "fa-IR-u-ca-gregory" : "en-US";
  const weekStartsOn = isRTL ? 6 : 0;

  const [days, setDays] = useState(90);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [activeMonthKey, setActiveMonthKey] = useState("");
  const [recentLimit, setRecentLimit] = useState(10);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setRecentLimit(10);
    try {
      const response = await apiRequest({
        method: "GET",
        url: API_ROOT + "/services/billing/usage/?days=" + days + "&limit=10",
      });
      setReport(response.data?.data || response.data || null);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
        requestError?.response?.data?.detail ||
        "Unable to load usage data."
      );
    } finally {
      setLoading(false);
    }
  }, [days]);

  const loadMore = useCallback(async () => {
    const nextLimit = Math.min(recentLimit + 10, 50);
    if (nextLimit <= recentLimit || loadingMore) return;

    setLoadingMore(true);
    setError("");
    try {
      const response = await apiRequest({
        method: "GET",
        url: API_ROOT + "/services/billing/usage/?days=" + days + "&limit=" + nextLimit,
      });
      setReport(response.data?.data || response.data || null);
      setRecentLimit(nextLimit);
    } catch (requestError) {
      setError(
        requestError?.response?.data?.message ||
        requestError?.response?.data?.detail ||
        "Unable to load more charges."
      );
    } finally {
      setLoadingMore(false);
    }
  }, [days, recentLimit, loadingMore]);

  const handlePeriodChange = (_, value) => {
    if (value !== null && value !== days) {
      setRecentLimit(10);
      setDays(value);
    }
  };

  const handleRefresh = () => {
    setRecentLimit(10);
    void load();
  };

  useEffect(() => { void load(); }, [load]);

  const daily = useMemo(
    () => Array.isArray(report?.daily) ? report.daily : [],
    [report],
  );
  const recent = useMemo(
    () => Array.isArray(report?.recent) ? report.recent : [],
    [report],
  );
  const maxDaily = useMemo(
    () => Math.max(0, ...daily.map((item) => Number(item.amount || 0))),
    [daily],
  );
  const peakDay = useMemo(
    () => daily.reduce((peak, item) =>
      Number(item.amount || 0) > Number(peak?.amount || 0) ? item : peak, null),
    [daily],
  );
  const calendarMonths = useMemo(
    () => buildCalendarMonths(daily, weekStartsOn).reverse(),
    [daily, weekStartsOn],
  );
  const weekDays = useMemo(() => {
    const sunday = new Date(Date.UTC(2024, 0, 7));
    return Array.from({ length: 7 }, (_, index) => {
      const day = (weekStartsOn + index) % 7;
      return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" })
        .format(new Date(sunday.getTime() + day * 86400000));
    });
  }, [locale, weekStartsOn]);

  const currentDate = new Date();
  const currentMonthKey = currentDate.getFullYear() + "-" + String(currentDate.getMonth() + 1).padStart(2, "0");
  const todayKey = dateKey(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
  const activeMonth = calendarMonths.find((month) => month.key === activeMonthKey)
    || calendarMonths.find((month) => month.key === currentMonthKey)
    || calendarMonths[0]
    || null;
  const activeMonthIndex = activeMonth
    ? calendarMonths.findIndex((month) => month.key === activeMonth.key)
    : -1;
  const selectedDay = selectedDate
    ? daily.find((item) => item.date === selectedDate) || null
    : null;
  const monthDays = activeMonth?.cells.filter((cell) => cell.inRange) || [];
  const monthTransactions = monthDays.reduce((sum, cell) => sum + cell.transactions, 0);
  const monthAverage = monthDays.length ? activeMonth.total / monthDays.length : 0;
  const monthPeakDay = monthDays.reduce((peak, cell) =>
    Number(cell.amount || 0) > Number(peak?.amount || 0) ? cell : peak, null);
  const monthLabel = activeMonth
    ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(activeMonth.date)
    : "";

  useEffect(() => {
    if (!calendarMonths.length) return;
    if (calendarMonths.some((month) => month.key === activeMonthKey)) return;
    const now = new Date();
    const nowKey = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
    const initialMonth = calendarMonths.find((month) => month.key === nowKey)
      || calendarMonths[0];
    if (initialMonth) setActiveMonthKey(initialMonth.key);
  }, [calendarMonths, activeMonthKey]);

  const deckMonths = calendarMonths
    .map((month, index) => ({ month, offset: index - activeMonthIndex }))
    .filter((entry) => Math.abs(entry.offset) <= 2);

  const moveMonth = (offset) => {
    const nextIndex = activeMonthIndex + offset;
    if (nextIndex < 0 || nextIndex >= calendarMonths.length) return;
    setActiveMonthKey(calendarMonths[nextIndex].key);
    setSelectedDate("");
  };

  const jumpToNow = () => {
    const month = calendarMonths.find((item) => item.key === currentMonthKey)
      || calendarMonths[0];
    if (month) setActiveMonthKey(month.key);
    setSelectedDate(daily.some((item) => item.date === todayKey) ? todayKey : "");
  };

  const handleDateSelect = (date) => {
    setSelectedDate((current) => current === date ? "" : date);
  };

  const handleCalendarDragEnd = (_, info) => {
    const distance = info.offset.x;
    const velocity = info.velocity.x;
    const hasEnoughTravel = Math.abs(distance) >= 24;
    const hasQuickFlick = Math.abs(velocity) >= 340 && Math.abs(distance) >= 6;
    if (!hasEnoughTravel && !hasQuickFlick) return;

    const fingerDirection = Math.abs(distance) >= 6 ? Math.sign(distance) : Math.sign(velocity);
    if (!fingerDirection) return;

    // Newest month is first: a left flick moves to the older card on the right.
    const nextIndex = activeMonthIndex + (fingerDirection < 0 ? 1 : -1);
    if (nextIndex < 0 || nextIndex >= calendarMonths.length) return;

    setSelectedDate("");
    setActiveMonthKey(calendarMonths[nextIndex].key);
  };

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3.25 }, minWidth: 0 }}>
      <Stack spacing={{ xs: 2, md: 2.5 }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          alignItems={{ xs: "stretch", sm: "center" }}
          justifyContent="space-between"
          gap={1.5}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: "-0.035em" }}>{t("Usage")}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
              {t("Track your service spending, daily trends, and account balance.")}
            </Typography>
          </Box>

          <Stack direction="row" gap={1} alignItems="center" justifyContent={{ xs: "space-between", sm: "flex-end" }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={days}
              aria-label={t("Period")}
              onChange={handlePeriodChange}
              sx={{
                bgcolor: "background.paper",
                "& .MuiToggleButton-root": {
                  px: { xs: 1.15, sm: 1.5 }, py: 0.7, minWidth: 48,
                  borderColor: "divider", fontSize: 12, fontWeight: 800,
                },
              }}
            >
              <ToggleButton value={7} aria-label={t("Last 7 days")}>7D</ToggleButton>
              <ToggleButton value={30} aria-label={t("Last 30 days")}>30D</ToggleButton>
              <ToggleButton value={90} aria-label={t("Last 90 days")}>90D</ToggleButton>
            </ToggleButtonGroup>
            <Tooltip title={t("Refresh")} arrow>
              <span>
                <IconButton onClick={handleRefresh} disabled={loading} aria-label={t("Refresh")} sx={{ border: "1px solid", borderColor: "divider", borderRadius: "9px" }}>
                  <RefreshRoundedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        {error ? (
          <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>{t("Retry")}</Button>}>
            {error}
          </Alert>
        ) : null}

        <Paper
          variant="outlined"
          sx={{
            p: { xs: 1.75, sm: 2.25, md: 2.5 },
            borderRadius: "14px",
            minWidth: 0,
            background: theme.palette.mode === "dark"
              ? "linear-gradient(120deg, " + alpha(theme.palette.primary.main, 0.12) + ", " + theme.palette.background.paper + " 52%)"
              : "linear-gradient(120deg, " + alpha(theme.palette.primary.main, 0.075) + ", " + theme.palette.background.paper + " 52%)",
          }}
        >
          <Grid container spacing={{ xs: 1.75, md: 0 }} alignItems="center">
            <Grid size={{ xs: 12, md: 4 }}>
              <Stack spacing={0.5} sx={{ minWidth: 0, pr: { md: 2 } }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ width: 36, height: 36, display: "grid", placeItems: "center", borderRadius: "9px", color: "primary.main", bgcolor: (t) => alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.2 : 0.12) }}>
                    <AccountBalanceWalletOutlinedIcon fontSize="small" />
                  </Box>
                  <Typography variant="body2" color="text.secondary" fontWeight={750}>{t("Available credit")}</Typography>
                </Stack>
                <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: "-0.035em", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere", mt: 0.25 }}>
                  {loading ? <Skeleton width={160} /> : report ? formatMoney(report.balance, locale) + " Toman" : "—"}
                </Typography>
                <Typography variant="caption" color="text.secondary">{t("Current account balance")}</Typography>
              </Stack>
            </Grid>

            <Grid size={{ xs: 6, md: 2 }}>
              <SummaryMetric
                title={t("Spent today")}
                value={loading ? "—" : report ? formatMoney(report.today, locale) + " Toman" : "—"}
                detail={report ? formatDate(report.to, { dateStyle: "medium" }, locale) : ""}
              />
            </Grid>
            <Grid size={{ xs: 6, md: 2 }} sx={{ borderInlineStart: { md: "1px solid" }, borderColor: "divider" }}>
              <SummaryMetric
                title={t("Total spent")}
                value={loading ? "—" : report ? formatMoney(report.period_total, locale) + " Toman" : "—"}
                detail={t("Selected period")}
              />
            </Grid>
            <Grid size={{ xs: 6, md: 2 }} sx={{ borderInlineStart: { md: "1px solid" }, borderColor: "divider" }}>
              <SummaryMetric
                title={t("Average per day")}
                value={loading ? "—" : report ? formatMoney(report.average_daily, locale) + " Toman" : "—"}
                detail={t("Selected period")}
              />
            </Grid>
            <Grid size={{ xs: 6, md: 2 }} sx={{ borderInlineStart: { md: "1px solid" }, borderColor: "divider" }}>
              <SummaryMetric
                title={t("Transactions")}
                value={loading ? "—" : report ? Number(report.transaction_count || 0).toLocaleString(locale) : "—"}
                detail={t("Metering debit entries")}
              />
            </Grid>
          </Grid>
        </Paper>

        <UsageChartPanel
          daily={daily}
          byService={report?.by_service}
          total={report?.period_total || 0}
          locale={locale}
          theme={theme}
          t={t}
        />

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.25 }, borderRadius: "14px", minWidth: 0 }}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", md: "center" }}
            gap={1.25}
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="h6" fontWeight={850}>{t("Daily consumption")}</Typography>
              <Typography variant="caption" color="text.secondary">
                {t("Browse months one at a time. Drag the calendar card to move through history.")}
              </Typography>
            </Box>
            <Stack direction="row" alignItems="center" gap={1} sx={{ width: { xs: "100%", md: "auto" }, justifyContent: "space-between" }}>
              {peakDay && Number(peakDay.amount || 0) > 0 ? (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<ShowChartOutlinedIcon />}
                  label={t("Highest spend day") + ": " + formatDate(peakDay.date, { dateStyle: "medium" }, locale)}
                  sx={{ maxWidth: "100%", fontWeight: 700, "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" } }}
                />
              ) : <Box />}
              <Button
                size="small"
                variant="outlined"
                startIcon={<TodayOutlinedIcon />}
                onClick={jumpToNow}
                disabled={!calendarMonths.length}
                sx={{ flexShrink: 0, borderRadius: "9px", fontWeight: 850, px: 1.5 }}
              >
                {t("Now")}
              </Button>
            </Stack>
          </Stack>

          {loading ? (
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, lg: 7 }}><Skeleton variant="rounded" height={330} /></Grid>
              <Grid size={{ xs: 12, lg: 5 }}><Skeleton variant="rounded" height={330} /></Grid>
            </Grid>
          ) : calendarMonths.length && activeMonth ? (
            <Grid container spacing={{ xs: 2, lg: 2.5 }} alignItems="stretch">
              <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                <Stack spacing={1.1}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                    <Typography variant="caption" color="text.secondary" fontWeight={750} sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {activeMonthIndex + 1} / {calendarMonths.length}
                    </Typography>
                    <Stack direction="row" alignItems="center" gap={0.5}>
                      <Tooltip title={t("Previous month")} arrow>
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => moveMonth(1)}
                            disabled={activeMonthIndex >= calendarMonths.length - 1}
                            aria-label={t("Previous month")}
                            sx={{ border: "1px solid", borderColor: "divider", borderRadius: "9px" }}
                          >
                            {isRTL ? <ChevronRightRoundedIcon /> : <ChevronLeftRoundedIcon />}
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={t("Next month")} arrow>
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => moveMonth(-1)}
                            disabled={activeMonthIndex <= 0}
                            aria-label={t("Next month")}
                            sx={{ border: "1px solid", borderColor: "divider", borderRadius: "9px" }}
                          >
                            {isRTL ? <ChevronLeftRoundedIcon /> : <ChevronRightRoundedIcon />}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </Stack>

                  <Box
                    sx={{
                      position: "relative",
                      width: "100%",
                      maxWidth: { xs: "100%", lg: "560px" },
                      mx: "auto",
                      minWidth: 0,
                      px: { xs: "16px", sm: "22px" },
                      pb: "11px",
                      overflow: "visible",
                      isolation: "isolate",
                    }}
                  >
                    {deckMonths.map(({ month, offset }) => {
                      const depth = Math.abs(offset);
                      const isActive = offset === 0;
                      return (
                        <motion.div
                          key={month.key}
                          drag={isActive ? "x" : false}
                          dragDirectionLock
                          dragConstraints={{ left: 0, right: 0 }}
                          dragElastic={0.88}
                          dragMomentum={false}
                          dragTransition={{ bounceStiffness: 420, bounceDamping: 32 }}
                          onDragEnd={isActive ? handleCalendarDragEnd : undefined}
                          initial={false}
                          animate={{
                            x: offset * 19,
                            y: depth * 7,
                            scale: 1 - depth * 0.024,
                            rotate: offset * 0.55,
                            opacity: 1 - depth * 0.12,
                          }}
                          transition={{
                            type: "spring",
                            stiffness: 310,
                            damping: 30,
                            mass: 0.78,
                          }}
                          style={{
                            position: isActive ? "relative" : "absolute",
                            inset: isActive ? "auto" : 0,
                            width: "100%",
                            zIndex: 30 - depth,
                            transformOrigin: "center center",
                            pointerEvents: isActive ? "auto" : "none",
                            touchAction: isActive ? "pan-y" : "auto",
                            cursor: isActive ? "grab" : "default",
                            willChange: "transform",
                          }}
                          whileDrag={{
                            scale: 0.985,
                            zIndex: 40,
                            cursor: "grabbing",
                          }}
                          aria-hidden={!isActive}
                          inert={!isActive}
                        >
                          {isActive ? (
                            <CalendarMonth
                              month={month}
                              locale={locale}
                              weekDays={weekDays}
                              maxDaily={maxDaily}
                              selectedDate={selectedDate}
                              onSelect={handleDateSelect}
                              theme={theme}
                              t={t}
                            />
                          ) : (
                            <Paper
                              variant="outlined"
                              aria-hidden="true"
                              sx={{
                                position: "relative",
                                height: "100%",
                                minHeight: "100%",
                                borderRadius: "14px",
                                borderColor: alpha(theme.palette.primary.main, 0.2 + depth * 0.035),
                                background: "linear-gradient(135deg, "
                                  + alpha(theme.palette.background.paper, theme.palette.mode === "dark" ? 0.9 : 0.96)
                                  + ", " + alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.09 : 0.055) + ")",
                                backdropFilter: "blur(20px) saturate(1.25)",
                                WebkitBackdropFilter: "blur(20px) saturate(1.25)",
                                boxShadow: "inset 0 1px 0 "
                                  + alpha(theme.palette.common.white, theme.palette.mode === "dark" ? 0.13 : 0.74)
                                  + ", inset 0 -1px 0 " + alpha(theme.palette.common.black, 0.045)
                                  + ", 0 10px 24px " + alpha(theme.palette.common.black, 0.08),
                                overflow: "hidden",
                                "&::before": {
                                  content: '""',
                                  position: "absolute",
                                  inset: 0,
                                  borderRadius: "inherit",
                                  pointerEvents: "none",
                                  background: "linear-gradient(115deg, "
                                    + alpha(theme.palette.common.white, 0.24)
                                    + " 0%, transparent 39%, "
                                    + alpha(theme.palette.common.black, 0.035) + " 100%)",
                                },
                              }}
                            />
                          )}
                        </motion.div>
                      );
                    })}
                  </Box>

                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    alignItems={{ xs: "flex-start", sm: "center" }}
                    justifyContent="space-between"
                    gap={0.9}
                  >
                    <Stack direction="row" alignItems="center" spacing={0.7}>
                      <Typography variant="caption" color="text.secondary">{t("Less")}</Typography>
                      {[0.14, 0.28, 0.44, 0.62, 0.82].map((opacity) => (
                        <Box key={opacity} sx={{
                          width: 12, height: 12, borderRadius: "4px",
                          bgcolor: alpha(theme.palette.success.main, opacity),
                          border: "1px solid", borderColor: alpha(theme.palette.success.main, 0.24),
                        }} />
                      ))}
                      <Typography variant="caption" color="text.secondary">{t("More")}</Typography>
                    </Stack>

                  </Stack>
                </Stack>
              </Grid>

              <Grid size={{ xs: 12, lg: 6 }} sx={{ minWidth: 0 }}>
                <Paper
                  variant="outlined"
                  sx={{
                    height: "100%",
                    minHeight: { lg: 330 },
                    p: { xs: 1.6, sm: 2 },
                    borderRadius: "14px",
                    bgcolor: (currentTheme) => alpha(
                      currentTheme.palette.primary.main,
                      currentTheme.palette.mode === "dark" ? 0.055 : 0.035,
                    ),
                  }}
                >
                  <Stack spacing={1.6}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="overline" color="text.secondary" fontWeight={800} lineHeight={1.5}>
                          {t("Month overview")}
                        </Typography>
                        <Typography variant="h6" fontWeight={900} sx={{ textTransform: "capitalize", overflowWrap: "anywhere" }}>
                          {monthLabel}
                        </Typography>
                      </Box>
                      <Chip size="small" variant="outlined" label={t("Monthly")} sx={{ fontWeight: 800, flexShrink: 0 }} />
                    </Stack>

                    <Box>
                      <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Total consumption")}</Typography>
                      <Typography variant="h4" fontWeight={900} sx={{ mt: 0.15, letterSpacing: "-0.035em", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
                        {formatMoney(activeMonth.total, locale)}
                        <Typography component="span" variant="body2" color="text.secondary" fontWeight={750} sx={{ ml: 0.7 }}>
                          {t("Toman")}
                        </Typography>
                      </Typography>
                    </Box>

                    <Grid container spacing={1}>
                      {[
                        { label: t("Days with activity"), value: Number(activeMonth.daysWithActivity || 0).toLocaleString(locale) },
                        { label: t("Transactions"), value: monthTransactions.toLocaleString(locale) },
                        { label: t("Daily average"), value: formatMoney(monthAverage, locale) + " " + t("Toman") },
                        { label: t("Highest day"), value: monthPeakDay ? formatMoney(monthPeakDay.amount, locale) + " " + t("Toman") : "—" },
                      ].map((item) => (
                        <Grid key={item.label} size={{ xs: 6 }}>
                          <Box sx={{ p: 1.1, height: "100%", borderRadius: "10px", bgcolor: "background.paper", border: "1px solid", borderColor: "divider", minWidth: 0 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={700}>{item.label}</Typography>
                            <Typography variant="body2" fontWeight={900} sx={{ mt: 0.4, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
                              {item.value}
                            </Typography>
                            {item.label === t("Highest day") && monthPeakDay ? (
                              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.2 }}>
                                {formatDate(monthPeakDay.date, { month: "short", day: "numeric" }, locale)}
                              </Typography>
                            ) : null}
                          </Box>
                        </Grid>
                      ))}
                    </Grid>

                    <Divider />

                    {selectedDay ? (
                      <Box sx={{ p: 1.25, borderRadius: "11px", bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.13 : 0.075), border: "1px solid", borderColor: alpha(theme.palette.primary.main, 0.2) }}>
                        <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="caption" color="text.secondary" fontWeight={750}>{t("Selected date")}</Typography>
                            <Typography variant="body2" fontWeight={850}>
                              {formatDate(selectedDay.date, { dateStyle: "medium" }, locale)}
                            </Typography>
                          </Box>
                          <Button size="small" color="inherit" onClick={() => setSelectedDate("")} sx={{ minWidth: 0, px: 0.8, fontWeight: 800 }}>
                            {t("Clear selection")}
                          </Button>
                        </Stack>
                        <Grid container spacing={1} sx={{ mt: 0.5 }}>
                          <Grid size={{ xs: 6 }}>
                            <Typography variant="caption" color="text.secondary">{t("Consumption")}</Typography>
                            <Typography variant="body2" fontWeight={900} sx={{ fontVariantNumeric: "tabular-nums" }}>
                              {formatMoney(selectedDay.amount, locale)} {t("Toman")}
                            </Typography>
                          </Grid>
                          <Grid size={{ xs: 6 }}>
                            <Typography variant="caption" color="text.secondary">{t("Transactions")}</Typography>
                            <Typography variant="body2" fontWeight={900} sx={{ fontVariantNumeric: "tabular-nums" }}>
                              {Number(selectedDay.transactions || 0).toLocaleString(locale)}
                            </Typography>
                          </Grid>
                        </Grid>
                      </Box>
                    ) : (
                      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                        {t("Select a day to see its details. Select it again to clear the selection.")}
                      </Typography>
                    )}
                  </Stack>
                </Paper>
              </Grid>
            </Grid>
          ) : (
            <Box sx={{ py: 5, textAlign: "center" }}>
              <CalendarMonthOutlinedIcon sx={{ fontSize: 34, color: "text.disabled", mb: 1 }} />
              <Typography color="text.secondary">{t("No metered consumption in this period.")}</Typography>
            </Box>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: "14px", overflow: "hidden", minWidth: 0 }}>
          <Box sx={{ p: { xs: 1.5, sm: 2 }, pb: 1.25 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <ReceiptLongOutlinedIcon color="action" fontSize="small" />
              <Box>
                <Typography variant="h6" fontWeight={850}>{t("Recent charges")}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {t("Showing")} {recent.length} {t("of")} {Number(report?.recent_total ?? recent.length).toLocaleString(locale)} {t("recent charges")}
                </Typography>
              </Box>
            </Stack>
          </Box>
          <TableContainer sx={{ maxWidth: "100%", overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 780 }}>
              <TableHead>
                <TableRow>
                  <TableCell>{t("Date")}</TableCell>
                  <TableCell>{t("Service")}</TableCell>
                  <TableCell align="right">{t("Runtime hours")}</TableCell>
                  <TableCell align="right">{t("Hourly rate")}</TableCell>
                  <TableCell align="right">{t("Charged")}</TableCell>
                  <TableCell align="right">{t("Balance after")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={6}><Skeleton /></TableCell></TableRow>
                ) : recent.length ? (
                  recent.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDate(item.date, { dateStyle: "medium", timeStyle: "short" }, locale)}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 220, overflowWrap: "anywhere" }}>{item.service}</TableCell>
                      <TableCell align="right">{Number(item.usage_hours || 0).toLocaleString(locale)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(item.hourly_rate, locale)} Toman</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>{formatMoney(item.amount, locale)} Toman</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(item.balance_after, locale)} Toman</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} align="center">
                      <Typography color="text.secondary" py={2}>{t("No recent charges.")}</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          {report?.recent_has_more ? (
            <Box sx={{ display: "flex", justifyContent: "center", p: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
              <Button
                onClick={loadMore}
                disabled={loadingMore || loading || recentLimit >= 50}
                size="medium"
                variant="text"
                endIcon={<ExpandMoreRoundedIcon />}
                sx={{ borderRadius: "9px", px: 2.2, fontWeight: 850 }}
              >
                {loadingMore ? t("Loading more charges…") : t("Show 10 more")}
              </Button>
            </Box>
          ) : null}
        </Paper>
      </Stack>
    </Box>
  );
}
