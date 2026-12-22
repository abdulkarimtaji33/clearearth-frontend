import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Stack, Paper, Grid, Chip, Button, Skeleton, Alert, ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Link,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconArrowLeft, IconChartBar, IconTrendingUp, IconTrendingDown } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import Chart from 'react-apexcharts';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';

const fmt = (v, d = 0) => (v == null ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d }));
const money = (v, cur) => (v == null ? '—' : `${cur || ''} ${fmt(v, 0)}`.trim());

/** Change against the previous period of the same length. */
const Delta = ({ now, prev }) => {
  if (!prev) return null;
  const pct = ((now - prev) / prev) * 100;
  const up = pct >= 0;
  return (
    <Typography variant="caption" fontWeight={700} sx={{ color: up ? 'success.main' : 'error.main', display: 'inline-flex', alignItems: 'center', gap: 0.25 }}>
      {up ? <IconTrendingUp size={14} /> : <IconTrendingDown size={14} />}{Math.abs(pct).toFixed(0)}% vs previous period
    </Typography>
  );
};

const Kpi = ({ label, value, unit, hint, children, color = 'primary' }) => {
  const theme = useTheme();
  const c = theme.palette[color].main;
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, height: '100%', borderLeft: `4px solid ${c}` }}>
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.68rem' }}>{label}</Typography>
      <Stack direction="row" alignItems="baseline" spacing={0.75}>
        <Typography variant="h4" fontWeight={900} lineHeight={1.2}>{value}</Typography>
        {unit && <Typography variant="body2" color="text.secondary" fontWeight={600}>{unit}</Typography>}
      </Stack>
      {hint && <Typography variant="caption" color="text.secondary" display="block">{hint}</Typography>}
      {children}
    </Paper>
  );
};

const Section = ({ title, subtitle, children, sx }) => (
  <Paper variant="outlined" sx={{ borderRadius: 3, height: '100%', overflow: 'hidden', ...sx }}>
    <Box sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography variant="subtitle2" fontWeight={800}>{title}</Typography>
      {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
    </Box>
    <Box sx={{ p: 2.5 }}>{children}</Box>
  </Paper>
);

/** Horizontal bars, one hue: length = quantity, with the exact number written beside it. */
const BarList = ({ rows, unit, valueLabel, color, empty = 'Nothing to show for this period.' }) => {
  const theme = useTheme();
  const bar = color || theme.palette.primary.main;
  if (!rows?.length) return <Typography variant="body2" color="text.secondary">{empty}</Typography>;
  const max = Math.max(...rows.map((r) => r.qty), 0.0001);
  return (
    <Stack spacing={1.25}>
      {rows.map((r) => (
        <Box key={r.key}>
          <Stack direction="row" justifyContent="space-between" spacing={2}>
            <Typography variant="body2" fontWeight={600} noWrap title={r.label} sx={{ minWidth: 0 }}>{r.label}</Typography>
            <Typography variant="body2" fontWeight={800} sx={{ whiteSpace: 'nowrap' }}>
              {fmt(r.qty, 1)} <Typography component="span" variant="caption" color="text.secondary">{unit}</Typography>
              {valueLabel && r.value > 0 && <Typography component="span" variant="caption" color="text.secondary"> · {valueLabel(r.value)}</Typography>}
            </Typography>
          </Stack>
          <Box sx={{ height: 8, borderRadius: 4, bgcolor: alpha(bar, 0.12), mt: 0.5 }}>
            <Box sx={{ height: '100%', width: `${Math.max(2, (r.qty / max) * 100)}%`, borderRadius: 4, bgcolor: bar }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
};

/** The dashboard itself, used on its own page and inside the Operations dashboard. */
export const InventoryDashboardContent = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [days, setDays] = useState(90);
  const [uom, setUom] = useState('');
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiService.get('/warehouse/dashboard', { days, ...(uom ? { uom } : {}) })
      .then((r) => { if (alive) { setD(r?.data || null); setErr(''); if (!uom && r?.data?.uom) setUom(r.data.uom); } })
      .catch((e) => { if (alive) setErr(e?.response?.data?.message || 'Could not load the dashboard'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [days, uom]);

  const k = d?.kpis;
  const u = d?.uom || '';
  const cur = d?.currency;
  const inboundColor = theme.palette.primary.main;
  const outboundColor = theme.palette.warning.main;

  const chartOptions = {
    chart: { type: 'bar', toolbar: { show: false }, fontFamily: theme.typography.fontFamily, background: 'transparent' },
    colors: [inboundColor, outboundColor],
    plotOptions: { bar: { columnWidth: '55%', borderRadius: 4 } },
    stroke: { show: true, width: 2, colors: ['transparent'] },
    dataLabels: { enabled: false },
    xaxis: { categories: (d?.monthly || []).map((m) => m.month), labels: { style: { colors: theme.palette.text.secondary } } },
    yaxis: { labels: { formatter: (v) => fmt(v), style: { colors: theme.palette.text.secondary } } },
    grid: { borderColor: theme.palette.divider, strokeDashArray: 3 },
    legend: { position: 'top', horizontalAlign: 'left', markers: { size: 6 } },
    tooltip: { theme: theme.palette.mode, y: { formatter: (v) => `${fmt(v, 1)} ${u}` } },
  };

  const days2 = (v) => (v == null ? '—' : `${fmt(v, 1)} days`);

  return (
    <>
      <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" useFlexGap mb={2.5}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="caption" fontWeight={700} color="text.secondary">PERIOD</Typography>
          <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)}>
            {[[30, '30 days'], [90, '90 days'], [180, '6 months'], [365, '1 year']].map(([v, l]) => <ToggleButton key={v} value={v} sx={{ px: 1.5, textTransform: 'none', fontWeight: 600 }}>{l}</ToggleButton>)}
          </ToggleButtonGroup>
        </Stack>
        {d?.uoms?.length > 1 && (
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="caption" fontWeight={700} color="text.secondary">QUANTITIES IN</Typography>
            <ToggleButtonGroup size="small" exclusive value={uom || d.uom} onChange={(_, v) => v && setUom(v)}>
              {d.uoms.map((x) => <ToggleButton key={x.uom} value={x.uom} sx={{ px: 1.5, textTransform: 'none', fontWeight: 600 }}>{x.uom} ({fmt(x.onHand)})</ToggleButton>)}
            </ToggleButtonGroup>
          </Stack>
        )}
      </Stack>

      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      {loading && !d && <Grid container spacing={2}>{[0, 1, 2, 3].map((i) => <Grid key={i} size={{ xs: 6, md: 3 }}><Skeleton variant="rounded" height={96} /></Grid>)}</Grid>}

      {d && (
        <Box sx={{ opacity: loading ? 0.55 : 1, transition: 'opacity .15s' }}>
          <Grid container spacing={2} mb={2.5}>
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Stock on hand" value={fmt(k.onHand, 1)} unit={u} hint={`${k.onHandLots} lots or groups in the warehouse`} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Received" value={fmt(k.received, 1)} unit={u} color="info"><Delta now={k.received} prev={k.receivedPrev} /></Kpi></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Sent out" value={fmt(k.outbound, 1)} unit={u} color="warning"><Delta now={k.outbound} prev={k.outboundPrev} /></Kpi></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Net movement" value={`${k.net > 0 ? '+' : ''}${fmt(k.net, 1)}`} unit={u} color={k.net >= 0 ? 'success' : 'error'} hint="Received minus sent out" /></Grid>
            {d.showMoney && <Grid size={{ xs: 6, md: 3 }}><Kpi label="Sales value" value={money(k.salesValue, cur)} color="success"><Delta now={k.salesValue} prev={k.salesValuePrev} /></Kpi></Grid>}
            {d.showMoney && <Grid size={{ xs: 6, md: 3 }}><Kpi label="Average sale price" value={money(k.avgSalePrice, cur)} unit={k.avgSalePrice != null ? `/ ${u}` : ''} color="success" hint="Sales with a price only" /></Grid>}
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Waiting for inspection" value={fmt(k.pendingInspectionQty, 1)} unit={u} color="warning" hint={`${k.pendingInspectionLots} lots not yet assessed`} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Kpi label="Average days to sell" value={k.avgDaysToSell == null ? '—' : fmt(k.avgDaysToSell, 0)} unit={k.avgDaysToSell == null ? '' : 'days'} hint="Received to sold, all sold lots" /></Grid>
          </Grid>

          <Grid container spacing={2.5} mb={2.5}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Section title="Inbound and outbound by month" subtitle={`Quantity in ${u}. Outbound counts completed outbounds.`}>
                <Chart type="bar" height={290} series={[{ name: 'Received', data: d.monthly.map((m) => m.inbound) }, { name: 'Sent out', data: d.monthly.map((m) => m.outbound) }]} options={chartOptions} />
              </Section>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Section title="Stock by status" subtitle={`In ${u}, stock on hand`}>
                <BarList rows={d.byStatus} unit={u} empty="No stock on hand in this unit." />
              </Section>
            </Grid>
          </Grid>

          <Grid container spacing={2.5} mb={2.5}>
            <Grid size={{ xs: 12, md: 4 }}><Section title="Stock by category" subtitle="Material type"><BarList rows={d.byMaterial} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 4 }}><Section title="Stock by item"><BarList rows={d.byItem} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 4 }}><Section title="Stock by location"><BarList rows={d.byLocation} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 4 }}><Section title="Stock by condition" subtitle="From the condition tag on each lot"><BarList rows={d.byCondition} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 4 }}><Section title="What received material was sorted into" subtitle={`Everything received in the last ${days} days`}><BarList rows={d.disposition} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Section title="Stock ageing" subtitle="Days since the stock on hand was received">
                <BarList rows={d.ageing.map((a) => ({ key: a.label, label: `${a.label} · ${a.lots} lots`, qty: a.qty }))} unit={u} color={theme.palette.info.main} />
              </Section>
            </Grid>
          </Grid>

          <Grid container spacing={2.5} mb={2.5}>
            <Grid size={{ xs: 12, md: 6 }}><Section title="Received by customer" subtitle={`Last ${days} days`}><BarList rows={d.inbound.byCustomer} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 6 }}><Section title="Received by GRN" subtitle={`Last ${days} days`}><BarList rows={d.inbound.byGrn} unit={u} /></Section></Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Section title="Sent out by buyer" subtitle={d.showMoney ? `Quantity and sales value (${cur})` : 'Quantity'}>
                <BarList rows={d.outbound.byBuyer} unit={u} color={theme.palette.warning.main} valueLabel={d.showMoney ? (v) => money(v, cur) : null} />
              </Section>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Section title="Sent out by item type" subtitle={d.showMoney ? `Quantity and sales value (${cur})` : 'Quantity'}>
                <BarList rows={d.outbound.byType} unit={u} color={theme.palette.warning.main} valueLabel={d.showMoney ? (v) => money(v, cur) : null} />
              </Section>
            </Grid>
          </Grid>

          <Grid container spacing={2.5} mb={2.5}>
            <Grid size={{ xs: 12, md: 5 }}>
              <Section title="Turnaround" subtitle={`Average over ${d.turnaround.lotsMeasured} sold lots and every inspected lot`}>
                <Stack spacing={1.5}>
                  {[['Received to inspected', d.turnaround.receivedToInspected], ['Inspected to sold', d.turnaround.inspectedToSold], ['Received to sold', d.turnaround.receivedToSold]].map(([l, v]) => (
                    <Stack key={l} direction="row" justifyContent="space-between"><Typography variant="body2">{l}</Typography><Typography variant="body2" fontWeight={800}>{days2(v)}</Typography></Stack>
                  ))}
                </Stack>
              </Section>
            </Grid>
            {d.showMoney && (
              <Grid size={{ xs: 12, md: 7 }}>
                <Section title="Average sale price" subtitle={`Per ${u}, sales with a price in the last ${days} days`}>
                  {d.avgPrice.byType.length ? (
                    <Grid container spacing={2}>
                      {[['By item type', d.avgPrice.byType], ['By condition', d.avgPrice.byCondition]].map(([t, rows]) => (
                        <Grid key={t} size={{ xs: 12, sm: 6 }}>
                          <Typography variant="caption" fontWeight={800} color="text.secondary">{t.toUpperCase()}</Typography>
                          <Table size="small"><TableBody>
                            {rows.map((r) => <TableRow key={r.key}><TableCell sx={{ px: 0, border: 0 }}>{r.label}</TableCell><TableCell align="right" sx={{ px: 0, border: 0, fontWeight: 800 }}>{money(r.avgPrice, cur)}</TableCell></TableRow>)}
                          </TableBody></Table>
                        </Grid>
                      ))}
                    </Grid>
                  ) : <Typography variant="body2" color="text.secondary">No priced sales in this period.</Typography>}
                  {d.salesInOtherCurrency > 0 && <Typography variant="caption" color="text.secondary" display="block" mt={1}>{d.salesInOtherCurrency} sale line(s) in another currency are not included.</Typography>}
                </Section>
              </Grid>
            )}
          </Grid>

          <Section title="Slow-moving stock" subtitle="On hand and untouched for 60 days or more">
            {d.slowMoving.count === 0 ? (
              <Typography variant="body2" color="text.secondary">Nothing has been sitting still for 60 days or more.</Typography>
            ) : (
              <>
                <Typography variant="body2" mb={1.5}><b>{d.slowMoving.count}</b> lots, {fmt(d.slowMoving.qty, 1)} {u}</Typography>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Lot</TableCell><TableCell>Item</TableCell><TableCell align="right">Quantity</TableCell><TableCell>Status</TableCell><TableCell>Location</TableCell><TableCell align="right">Idle</TableCell></TableRow></TableHead>
                  <TableBody>
                    {d.slowMoving.rows.map((r) => (
                      <TableRow key={r.lotId} hover>
                        <TableCell><Link component="button" underline="hover" onClick={() => navigate(`/erp/warehouse/batch/${r.lotId}`)} sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.code}</Link></TableCell>
                        <TableCell>{r.item}</TableCell>
                        <TableCell align="right">{fmt(r.qty, 1)} {r.uom}</TableCell>
                        <TableCell><Chip size="small" label={r.statusLabel} sx={{ fontWeight: 600 }} /></TableCell>
                        <TableCell>{r.location}</TableCell>
                        <TableCell align="right"><Tooltip title="Days since the last movement"><b>{r.idleDays} days</b></Tooltip></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}
          </Section>
        </Box>
      )}
    </>
  );
};

const InventoryDashboard = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  return (
    <PageContainer title="Inventory dashboard" description="Stock, movement, ageing and sales overview">
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ width: 46, height: 46, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <IconChartBar size={24} color={theme.palette.primary.main} />
          </Box>
          <Box>
            <Typography variant="h4" fontWeight={800}>Inventory dashboard</Typography>
            <Typography variant="body2" color="text.secondary">Stock on hand, inbound and outbound, ageing and sales</Typography>
          </Box>
        </Stack>
        <Button startIcon={<IconArrowLeft size={18} />} onClick={() => navigate('/erp/warehouse')}>Back to inventory</Button>
      </Stack>
      <InventoryDashboardContent />
    </PageContainer>
  );
};

export default InventoryDashboard;
