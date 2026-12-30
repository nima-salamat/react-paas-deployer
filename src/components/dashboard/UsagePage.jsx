import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, FormControl, Grid, InputLabel,
  MenuItem, Paper, Select, Skeleton, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Typography,
} from "@mui/material";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import CalendarMonthOutlinedIcon from "@mui/icons-material/CalendarMonthOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShowChartOutlinedIcon from "@mui/icons-material/ShowChartOutlined";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import apiRequest from "../customHooks/apiRequest";
import { useLocale } from "../../i18n/LocaleProvider.jsx";

const API_ROOT = `https://${import.meta.env.VITE_API_BASE}`.replace(/\/+$/, "");
const formatMoney = (value) => `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 3 })} Toman`;
const formatDate = (value, options = {}) => {
  const isDateOnly = typeof value === "string" && value.length === 10 &&
    value[4] === "-" && value[7] === "-";
  const date = new Date(isDateOnly ? value + "T12:00:00" : value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(undefined, options).format(date);
};

function MetricCard({ icon, title, value, loading, detail }) {
  return (
    <Card variant="outlined" sx={{ height: "100%", borderRadius: 2.5, boxShadow: "none" }}>
      <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
        <Stack direction="row" spacing={1.25} alignItems="flex-start">
          <Box sx={{ width: 38, height: 38, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 1.75, color: "primary.main", bgcolor: "action.hover" }}>
            {icon}
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="caption" color="text.secondary" fontWeight={750}>{title}</Typography>
            <Typography variant="h6" sx={{ fontWeight: 900, mt: 0.35, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
              {loading ? <Skeleton width={110} /> : value}
            </Typography>
            {detail && <Typography variant="caption" color="text.secondary">{detail}</Typography>}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function UsagePage() {
  const { t } = useLocale();
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest({ method: "GET", url: `${API_ROOT}/services/billing/usage/?days=${days}` });
      setReport(response.data?.data || response.data || null);
    } catch (requestError) {
      setError(requestError?.response?.data?.message || requestError?.response?.data?.detail || "Unable to load usage data.");
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => { void load(); }, [load]);

  const daily = Array.isArray(report?.daily) ? report.daily : [];
  const maxDaily = useMemo(() => Math.max(0, ...daily.map((item) => Number(item.amount || 0))), [daily]);
  const peakDay = useMemo(
    () => daily.reduce((peak, item) => Number(item.amount || 0) > Number(peak?.amount || 0) ? item : peak, null),
    [daily],
  );
  const recent = Array.isArray(report?.recent) ? report.recent : [];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3.5 }, minWidth: 0 }}>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" gap={1.5}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: "-0.03em" }}>{t("Usage")}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>{t("Track your service spending, daily trends, and account balance.")}</Typography>
          </Box>
          <Stack direction="row" gap={1} alignItems="center">
            <FormControl size="small" sx={{ minWidth: 132 }}>
              <InputLabel id="usage-period-label">{t("Period")}</InputLabel>
              <Select labelId="usage-period-label" value={days} label={t("Period")} onChange={(event) => setDays(Number(event.target.value))}>
                <MenuItem value={7}>{t("Last 7 days")}</MenuItem>
                <MenuItem value={30}>{t("Last 30 days")}</MenuItem>
                <MenuItem value={90}>{t("Last 90 days")}</MenuItem>
              </Select>
            </FormControl>
            <Button variant="outlined" startIcon={<RefreshRoundedIcon />} onClick={load} disabled={loading}>{t("Refresh")}</Button>
          </Stack>
        </Stack>

        {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={load}>{t("Retry")}</Button>}>{error}</Alert>}

        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<AccountBalanceWalletOutlinedIcon />} title={t("Available credit")} value={report ? formatMoney(report.balance) : "—"} loading={loading} detail={t("Current account balance")} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<CalendarMonthOutlinedIcon />} title={t("Spent today")} value={report ? formatMoney(report.today) : "—"} loading={loading} detail={formatDate(report?.to, { dateStyle: "medium" })} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<ShowChartOutlinedIcon />} title={t("Total spent")} value={report ? formatMoney(report.period_total) : "—"} loading={loading} detail={t("Selected period")} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<ShowChartOutlinedIcon />} title={t("Average per day")} value={report ? formatMoney(report.average_daily) : "—"} loading={loading} detail={t("Selected period")} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<ReceiptLongOutlinedIcon />} title={t("Transactions")} value={report ? Number(report.transaction_count || 0).toLocaleString() : "—"} loading={loading} detail={t("Metering debit entries")} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, lg: 4 }}>
            <MetricCard icon={<CalendarMonthOutlinedIcon />} title={t("Highest spend day")} value={report ? formatMoney(peakDay?.amount || 0) : "—"} loading={loading} detail={formatDate(peakDay?.date, { dateStyle: "medium" })} />
          </Grid>
        </Grid>

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2.5, minWidth: 0 }}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={0.5}>
            <Box>
              <Typography variant="h6" fontWeight={850}>{t("Daily consumption")}</Typography>
              <Typography variant="caption" color="text.secondary">{t("Amounts charged by the runtime billing ledger, grouped by local date.")}</Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" fontWeight={750}>{report ? formatMoney(report.period_total) : "—"}</Typography>
          </Stack>
          {loading ? (
            <Skeleton variant="rounded" height={210} sx={{ mt: 2 }} />
          ) : daily.length ? (
            <Box sx={{ mt: 2, overflowX: "auto", pb: 0.5 }}>
              <Box sx={{ minWidth: { xs: 620, md: 0 }, height: 210, display: "grid", gridTemplateColumns: `repeat(${daily.length}, minmax(0, 1fr))`, alignItems: "end", gap: 0.75 }}>
                {daily.map((item) => {
                  const amount = Number(item.amount || 0);
                  const height = maxDaily > 0 ? Math.max(3, (amount / maxDaily) * 100) : 3;
                  return (
                    <Stack key={item.date} alignItems="center" justifyContent="flex-end" sx={{ height: "100%", minWidth: 0 }}>
                      <Box
                        title={`${item.date}: ${formatMoney(amount)}`}
                        sx={{ width: "72%", minWidth: 5, maxWidth: 28, height: `${height}%`, minHeight: 3, borderRadius: "6px 6px 2px 2px", bgcolor: amount > 0 ? "primary.main" : "action.disabledBackground", transition: "height 180ms ease" }}
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.65, fontSize: 9, whiteSpace: "nowrap" }}>{item.date.slice(5)}</Typography>
                    </Stack>
                  );
                })}
              </Box>
            </Box>
          ) : (
            <Box sx={{ py: 5, textAlign: "center" }}>
              <Typography color="text.secondary">{t("No metered consumption in this period.")}</Typography>
            </Box>
          )}
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: "hidden", minWidth: 0 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" fontWeight={850}>{t("Daily breakdown")}</Typography>
            <Typography variant="caption" color="text.secondary">{t("One row per calendar day.")}</Typography>
          </Box>
          <TableContainer sx={{ maxWidth: "100%", overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 520 }}>
              <TableHead><TableRow><TableCell>{t("Date")}</TableCell><TableCell align="right">{t("Consumption")}</TableCell><TableCell align="right">{t("Transactions")}</TableCell></TableRow></TableHead>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={3}><Skeleton /></TableCell></TableRow> :
                  daily.length ? daily.slice().reverse().map((item) => (
                    <TableRow key={item.date} hover>
                      <TableCell>{formatDate(item.date, { dateStyle: "medium" })}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: "tabular-nums" }}>{formatMoney(item.amount)}</TableCell>
                      <TableCell align="right">{item.transactions}</TableCell>
                    </TableRow>
                  )) : <TableRow><TableCell colSpan={3} align="center"><Typography color="text.secondary" py={2}>{t("No daily records.")}</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper variant="outlined" sx={{ borderRadius: 2.5, overflow: "hidden", minWidth: 0 }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" fontWeight={850}>{t("Recent charges")}</Typography>
            <Typography variant="caption" color="text.secondary">{t("Latest runtime billing entries, up to 50.")}</Typography>
          </Box>
          <TableContainer sx={{ maxWidth: "100%", overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 780 }}>
              <TableHead><TableRow>
                <TableCell>{t("Date")}</TableCell><TableCell>{t("Service")}</TableCell>
                <TableCell align="right">{t("Runtime hours")}</TableCell><TableCell align="right">{t("Hourly rate")}</TableCell>
                <TableCell align="right">{t("Charged")}</TableCell><TableCell align="right">{t("Balance after")}</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {loading ? <TableRow><TableCell colSpan={6}><Skeleton /></TableCell></TableRow> :
                  recent.length ? recent.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatDate(item.date, { dateStyle: "medium", timeStyle: "short" })}</TableCell>
                      <TableCell sx={{ maxWidth: 220, overflowWrap: "anywhere" }}>{item.service}</TableCell>
                      <TableCell align="right">{Number(item.usage_hours || 0).toLocaleString()}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(item.hourly_rate)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap", fontWeight: 800 }}>{formatMoney(item.amount)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatMoney(item.balance_after)}</TableCell>
                    </TableRow>
                  )) : <TableRow><TableCell colSpan={6} align="center"><Typography color="text.secondary" py={2}>{t("No recent charges.")}</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      </Stack>
    </Box>
  );
}
