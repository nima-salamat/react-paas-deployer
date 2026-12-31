import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Chip, Divider, Grid, IconButton, Paper, Skeleton,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  ToggleButton, ToggleButtonGroup, Tooltip, Typography, alpha,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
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
    <Box sx={{ minWidth: 0, p: { xs: 1.35, sm: 1.6 }, border: "1px solid", borderColor: "divider", borderRadius: 2.5, bgcolor: "background.default" }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1.3 }}>
        <Typography variant="subtitle1" fontWeight={850} sx={{ textTransform: "capitalize" }}>{monthLabel}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={750} sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
          {formatMoney(month.total, locale)}
        </Typography>
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.45, mb: 0.7 }}>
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
                borderRadius: 1.25, color: "text.disabled", opacity: 0.35,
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
                  borderRadius: 1.25, aspectRatio: "1 / 1", p: 0,
                  display: "grid", placeItems: "center", minWidth: 0,
                  width: "100%", cursor: "pointer", fontFamily: "inherit",
                  fontSize: { xs: 10, sm: 11 }, fontWeight: isSelected ? 900 : cell.amount > 0 ? 750 : 550,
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

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest({
        method: "GET",
        url: API_ROOT + "/services/billing/usage/?days=" + days,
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
    () => buildCalendarMonths(daily, weekStartsOn),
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

  useEffect(() => {
    if (!daily.length) {
      setSelectedDate("");
      return;
    }
    const latestDate = report?.to && daily.some((item) => item.date === report.to)
      ? report.to
      : daily[daily.length - 1].date;
    setSelectedDate(latestDate);
  }, [daily, report?.to]);

  const activeDate = daily.some((item) => item.date === selectedDate)
    ? selectedDate
    : daily[daily.length - 1]?.date || "";
  const selectedDay = daily.find((item) => item.date === activeDate) || null;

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
              onChange={(_, value) => { if (value !== null) setDays(value); }}
              sx={{
                bgcolor: "background.paper",
                "& .MuiToggleButton-root": {
                  px: { xs: 1.15, sm: 1.5 }, py: 0.7, minWidth: 48,
                  borderColor: "divider", fontSize: 12, fontWeight: 800,
                },
              }}
            >
              <Tooltip title={t("Last 7 days")} arrow><ToggleButton value={7}>7D</ToggleButton></Tooltip>
              <Tooltip title={t("Last 30 days")} arrow><ToggleButton value={30}>30D</ToggleButton></Tooltip>
              <Tooltip title={t("Last 90 days")} arrow><ToggleButton value={90}>90D</ToggleButton></Tooltip>
            </ToggleButtonGroup>
            <Tooltip title={t("Refresh")} arrow>
              <span>
                <IconButton onClick={load} disabled={loading} aria-label={t("Refresh")} sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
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
            borderRadius: 3,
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
                  <Box sx={{ width: 36, height: 36, display: "grid", placeItems: "center", borderRadius: 1.8, color: "primary.main", bgcolor: (t) => alpha(t.palette.primary.main, t.palette.mode === "dark" ? 0.2 : 0.12) }}>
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

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2.25 }, borderRadius: 3, minWidth: 0 }}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            alignItems={{ xs: "flex-start", md: "center" }}
            gap={1}
            sx={{ mb: 2 }}
          >
            <Box>
              <Typography variant="h6" fontWeight={850}>{t("Daily consumption")}</Typography>
              <Typography variant="caption" color="text.secondary">
                {t("Amounts charged by the runtime billing ledger, grouped by local date.")}
              </Typography>
            </Box>
            {peakDay && Number(peakDay.amount || 0) > 0 ? (
              <Chip
                size="small"
                variant="outlined"
                icon={<ShowChartOutlinedIcon />}
                label={t("Highest spend day") + ": " + formatDate(peakDay.date, { dateStyle: "medium" }, locale)}
                sx={{ maxWidth: "100%", fontWeight: 700, "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" } }}
              />
            ) : null}
          </Stack>

          {loading ? (
            <Grid container spacing={1.5}>
              {[0, 1, 2].map((item) => (
                <Grid key={item} size={{ xs: 12, sm: 6, lg: 4 }}>
                  <Skeleton variant="rounded" height={300} />
                </Grid>
              ))}
            </Grid>
          ) : calendarMonths.length ? (
            <>
              <Grid container spacing={1.5}>
                {calendarMonths.map((month) => (
                  <Grid key={month.key} size={{ xs: 12, sm: 6, lg: 4 }}>
                    <CalendarMonth
                      month={month}
                      locale={locale}
                      weekDays={weekDays}
                      maxDaily={maxDaily}
                      selectedDate={activeDate}
                      onSelect={setSelectedDate}
                      theme={theme}
                      t={t}
                    />
                  </Grid>
                ))}
              </Grid>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                justifyContent="space-between"
                alignItems={{ xs: "stretch", sm: "center" }}
                gap={1.5}
                sx={{ mt: 2 }}
              >
                <Stack direction="row" alignItems="center" spacing={0.7}>
                  <Typography variant="caption" color="text.secondary">{t("Less")}</Typography>
                  {[0.14, 0.28, 0.44, 0.62, 0.82].map((opacity) => (
                    <Box key={opacity} sx={{
                      width: 13, height: 13, borderRadius: 0.7,
                      bgcolor: alpha(theme.palette.success.main, opacity),
                      border: "1px solid", borderColor: alpha(theme.palette.success.main, 0.24),
                    }} />
                  ))}
                  <Typography variant="caption" color="text.secondary">{t("More")}</Typography>
                </Stack>

                {selectedDay ? (
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    gap={2}
                    sx={{ p: 1.3, px: 1.6, borderRadius: 2, bgcolor: "action.hover", minWidth: { sm: 330 } }}
                  >
                    <Stack spacing={0.2} sx={{ minWidth: 0 }}>
                      <Typography variant="caption" color="text.secondary">{t("Selected day")}</Typography>
                      <Typography variant="body2" fontWeight={800} sx={{ whiteSpace: "nowrap" }}>
                        {formatDate(selectedDay.date, { dateStyle: "medium" }, locale)}
                      </Typography>
                    </Stack>
                    <Divider orientation="vertical" flexItem />
                    <Stack spacing={0.2} alignItems="flex-end">
                      <Typography variant="caption" color="text.secondary">{t("Consumption")}</Typography>
                      <Typography variant="body2" fontWeight={850} sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                        {formatMoney(selectedDay.amount, locale)} Toman
                      </Typography>
                    </Stack>
                    <Stack spacing={0.2} alignItems="flex-end">
                      <Typography variant="caption" color="text.secondary">{t("Transactions")}</Typography>
                      <Typography variant="body2" fontWeight={850} sx={{ fontVariantNumeric: "tabular-nums" }}>
                        {Number(selectedDay.transactions || 0).toLocaleString(locale)}
                      </Typography>
                    </Stack>
                  </Stack>
                ) : null}
              </Stack>
            </>
          ) : (
            <Box sx={{ py: 5, textAlign: "center" }}>
              <CalendarMonthOutlinedIcon sx={{ fontSize: 34, color: "text.disabled", mb: 1 }} />
              <Typography color="text.secondary">{t("No metered consumption in this period.")}</Typography>
            </Box>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: "hidden", minWidth: 0 }}>
          <Box sx={{ p: { xs: 1.5, sm: 2 }, pb: 1.25 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <ReceiptLongOutlinedIcon color="action" fontSize="small" />
              <Box>
                <Typography variant="h6" fontWeight={850}>{t("Recent charges")}</Typography>
                <Typography variant="caption" color="text.secondary">{t("Latest runtime billing entries, up to 50.")}</Typography>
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
        </Paper>
      </Stack>
    </Box>
  );
}
