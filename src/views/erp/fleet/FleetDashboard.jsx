import React, { useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, Grid, LinearProgress, Paper, Skeleton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconAlertTriangle, IconArrowRight, IconPlus, IconRoute, IconTruck } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import Chart from 'react-apexcharts';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import {
  HealthRing, Kpi, PageHeader, PapersChip, PlateBadge, Section, StatusChip, VEHICLE_STATUS, errText, fmtDateTime, fmtMoney, fmtNum, personName, sevColor,
} from './fleetShared';

const SEV_LABEL = { high: 'Urgent', medium: 'Soon', low: 'Note' };

/** One small tile per vehicle: who has it and what it is doing right now. */
const BoardTile = ({ v, onOpen }) => {
  const theme = useTheme();
  const c = theme.palette[VEHICLE_STATUS[v.status]?.color === 'default' ? 'grey' : VEHICLE_STATUS[v.status]?.color || 'primary']?.main;
  return (
    <Paper variant="outlined" onClick={onOpen} role="button" sx={{ p: 1.5, borderRadius: 2.5, cursor: 'pointer', borderLeft: `4px solid ${c}`, transition: 'box-shadow .15s', '&:hover': { boxShadow: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
        <PlateBadge vehicle={v} size="sm" />
        <HealthRing health={v.health} size={32} />
      </Stack>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 1 }}>
        <StatusChip status={v.status} />
        {v.papers !== 'ok' && <PapersChip state={v.papers} />}
      </Stack>
      <Typography variant="caption" fontWeight={700} display="block" noWrap sx={{ mt: 0.75 }}>{v.trip?.title || (v.status === 'available' ? 'Ready to go' : VEHICLE_STATUS[v.status]?.label)}</Typography>
      <Typography variant="caption" color="text.secondary" noWrap display="block">{personName(v.driver) || 'No driver'}{v.trip?.toLocation ? ` · to ${v.trip.toLocation}` : ''}</Typography>
    </Paper>
  );
};

const Bars = ({ rows, color, empty = 'Nothing to show for this period.', unit = '%', max = 100, onClick }) => {
  const theme = useTheme();
  const bar = color || theme.palette.primary.main;
  if (!rows?.length) return <Typography variant="body2" color="text.secondary">{empty}</Typography>;
  return (
    <Stack spacing={1.25}>
      {rows.map((r) => (
        <Box key={r.key} onClick={onClick ? () => onClick(r) : undefined} sx={{ cursor: onClick ? 'pointer' : 'default' }}>
          <Stack direction="row" justifyContent="space-between" spacing={2}>
            <Typography variant="body2" fontWeight={600} noWrap>{r.label}</Typography>
            <Typography variant="body2" fontWeight={800} sx={{ whiteSpace: 'nowrap' }}>{r.valueLabel}</Typography>
          </Stack>
          <Box sx={{ height: 8, borderRadius: 4, bgcolor: alpha(bar, 0.12), mt: 0.5 }}>
            <Box sx={{ height: '100%', width: `${Math.max(2, Math.min(100, (r.value / max) * 100))}%`, borderRadius: 4, bgcolor: bar }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
};

const FleetDashboard = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [days, setDays] = useState(90);
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiService.get('/fleet/dashboard', { days })
      .then((r) => { if (alive) { setD(r.data); setErr(''); } })
      .catch((e) => { if (alive) setErr(errText(e, 'Could not load the dashboard')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [days]);

  const k = d?.kpis;
  const money = d?.showMoney;
  const chartOptions = {
    chart: { type: 'bar', stacked: true, toolbar: { show: false }, fontFamily: theme.typography.fontFamily, background: 'transparent' },
    colors: [theme.palette.info.main, theme.palette.warning.main, theme.palette.secondary.main],
    plotOptions: { bar: { columnWidth: '50%', borderRadius: 3 } },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 2, colors: ['transparent'] },
    xaxis: { categories: (d?.monthly || []).map((m) => m.month), labels: { style: { colors: theme.palette.text.secondary } } },
    yaxis: { labels: { formatter: (v) => fmtNum(v), style: { colors: theme.palette.text.secondary } } },
    grid: { borderColor: theme.palette.divider, strokeDashArray: 3 },
    legend: { position: 'top', horizontalAlign: 'left', markers: { size: 6 } },
    tooltip: { theme: theme.palette.mode, y: { formatter: (v) => fmtMoney(v, 0) } },
  };

  return (
    <PageContainer title="Fleet dashboard">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Fleet dashboard" subtitle="Where every vehicle is, what needs attention, and what the fleet costs to run."
          actions={(
            <>
              {hasPermission('fleet.create') && <Button variant="outlined" startIcon={<IconRoute size={18} />} onClick={() => navigate('/erp/fleet/trips')} sx={{ borderRadius: 2, fontWeight: 700 }}>Plan a trip</Button>}
              {hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => navigate('/erp/fleet/vehicles?add=1')} sx={{ borderRadius: 2, fontWeight: 700 }}>Add vehicle</Button>}
            </>
          )}
        />
        <Stack direction="row" spacing={1} alignItems="center" mb={2.5}>
          <Typography variant="caption" fontWeight={700} color="text.secondary">PERIOD</Typography>
          <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => v && setDays(v)}>
            {[[30, '30 days'], [90, '90 days'], [180, '6 months'], [365, '1 year']].map(([v, l]) => <ToggleButton key={v} value={v} sx={{ px: 1.5, textTransform: 'none', fontWeight: 600 }}>{l}</ToggleButton>)}
          </ToggleButtonGroup>
        </Stack>

        {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
        {loading && !d && <Grid container spacing={2}>{[0, 1, 2, 3].map((i) => <Grid key={i} size={{ xs: 6, md: 3 }}><Skeleton variant="rounded" height={96} /></Grid>)}</Grid>}

        {d && (
          <Box sx={{ opacity: loading ? 0.55 : 1, transition: 'opacity .15s' }}>
            <Grid container spacing={2} mb={2.5}>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Vehicles" value={k.fleet} hint={`${k.available} available · ${k.on_trip} on a trip`} onClick={() => navigate('/erp/fleet/vehicles')} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Needs attention" value={k.alerts} color={k.alertsHigh ? 'error' : k.alerts ? 'warning' : 'success'} hint={k.alertsHigh ? `${k.alertsHigh} urgent` : k.alerts ? 'Nothing urgent' : 'All clear'} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="In the workshop" value={k.in_service} color="warning" hint={`${k.out_of_service} out of service`} onClick={() => navigate('/erp/fleet/maintenance')} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Fleet health" value={k.avgHealth ?? '—'} unit={k.avgHealth != null ? '/ 100' : ''} color={k.avgHealth >= 85 ? 'success' : k.avgHealth >= 60 ? 'warning' : 'error'} hint="Average of all vehicles" /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Trips" value={fmtNum(k.trips)} color="info" hint={`${fmtNum(k.km)} km driven`} onClick={() => navigate('/erp/fleet/trips')} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Utilisation" value={k.utilisation} unit="%" color="info" hint={`${k.idle} idle for a week`} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Kpi label="Fuel efficiency" value={k.avgKmPerL != null ? k.avgKmPerL.toFixed(1) : '—'} unit={k.avgKmPerL != null ? 'km/L' : ''} color="success" hint={`${fmtNum(k.litres)} L filled`} onClick={() => navigate('/erp/fleet/fuel')} /></Grid>
              {money ? (
                <Grid size={{ xs: 6, md: 3 }}><Kpi label="Running cost" value={fmtMoney(k.cost, 0)} color="warning" hint={k.costPerKm != null ? `${fmtMoney(k.costPerKm)} per km` : 'Fuel, services and other costs'} onClick={() => navigate('/erp/fleet/costs')} /></Grid>
              ) : (
                <Grid size={{ xs: 6, md: 3 }}><Kpi label="Time in workshop" value={fmtNum(k.downtimeHours)} unit="hours" hint="Completed services" /></Grid>
              )}
            </Grid>

            <Grid container spacing={2.5} mb={2.5}>
              <Grid size={{ xs: 12, lg: 7 }}>
                <Section title="Live board" subtitle="Every vehicle right now" action={<Button size="small" endIcon={<IconArrowRight size={15} />} onClick={() => navigate('/erp/fleet/trips')} sx={{ textTransform: 'none', fontWeight: 700 }}>Open timeline</Button>}>
                  {!d.board.length ? (
                    <Box sx={{ textAlign: 'center', py: 3 }}><IconTruck size={36} stroke={1.4} /><Typography fontWeight={700} mt={1}>No vehicles yet</Typography>{hasPermission('fleet.create') && <Button sx={{ mt: 1 }} variant="contained" onClick={() => navigate('/erp/fleet/vehicles?add=1')}>Add your first vehicle</Button>}</Box>
                  ) : (
                    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', xl: 'repeat(4, 1fr)' }, maxHeight: 420, overflow: 'auto', pr: 0.5 }}>
                      {d.board.map((v) => <BoardTile key={v.id} v={v} onOpen={() => navigate(`/erp/fleet/vehicles/${v.id}`)} />)}
                    </Box>
                  )}
                </Section>
              </Grid>
              <Grid size={{ xs: 12, lg: 5 }}>
                <Section title="Needs attention" subtitle={d.alerts.length ? `${d.alerts.length} item${d.alerts.length === 1 ? '' : 's'}, worst first` : 'Papers, services, licences and fuel warnings'} pad={0}>
                  {!d.alerts.length ? <Typography variant="body2" color="text.secondary" sx={{ p: 2.5 }}>Everything is in order. Expiring papers, overdue services and fuel warnings appear here.</Typography> : (
                    <Box sx={{ maxHeight: 420, overflow: 'auto' }}>
                      {d.alerts.map((a) => (
                        <Stack key={a.key || a.title + a.detail} direction="row" spacing={1.25} alignItems="flex-start" onClick={() => navigate(a.link)} sx={{ px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                          <IconAlertTriangle size={18} color={theme.palette[sevColor[a.severity] || 'info'].main} style={{ marginTop: 2, flexShrink: 0 }} />
                          <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={800}>{a.title}</Typography><Typography variant="caption" color="text.secondary">{a.detail}</Typography></Box>
                          <Chip size="small" color={sevColor[a.severity]} variant="outlined" label={SEV_LABEL[a.severity]} sx={{ fontWeight: 700 }} />
                        </Stack>
                      ))}
                    </Box>
                  )}
                </Section>
              </Grid>
            </Grid>

            <Grid container spacing={2.5} mb={2.5}>
              {money && (
                <Grid size={{ xs: 12, md: 8 }}>
                  <Section title="Running cost by month" subtitle="Fuel, maintenance and other costs (rejected costs are left out)">
                    <Chart type="bar" height={280} series={[{ name: 'Fuel', data: d.monthly.map((m) => m.fuel) }, { name: 'Maintenance', data: d.monthly.map((m) => m.maintenance) }, { name: 'Other', data: d.monthly.map((m) => m.other) }]} options={chartOptions} />
                  </Section>
                </Grid>
              )}
              {money && (
                <Grid size={{ xs: 12, md: 4 }}>
                  <Section title="Where the money goes" subtitle={`Last ${days} days`}>
                    <Bars rows={d.byCategory.map((c) => ({ key: c.label, label: c.label, value: c.amount, valueLabel: fmtMoney(c.amount, 0) }))} max={Math.max(...d.byCategory.map((c) => c.amount), 1)} color={theme.palette.warning.main} />
                  </Section>
                </Grid>
              )}
              <Grid size={{ xs: 12, md: money ? 6 : 6 }}>
                <Section title="Utilisation" subtitle="Share of days each vehicle made a trip">
                  <Bars rows={d.utilisation.slice(0, 8).map((u) => ({ key: u.id, label: `${u.code} · ${u.plate}`, value: u.utilisation, valueLabel: `${u.utilisation}%` }))} color={theme.palette.info.main} onClick={(r) => navigate(`/erp/fleet/vehicles/${r.key}`)} />
                </Section>
              </Grid>
              {money && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Section title="Most expensive vehicles" subtitle="Total cost in the period and cost per km">
                    <Bars rows={d.topCost.map((u) => ({ key: u.id, label: `${u.code} · ${u.plate}`, value: u.cost, valueLabel: `${fmtMoney(u.cost, 0)}${u.costPerKm != null ? ` · ${fmtMoney(u.costPerKm)}/km` : ''}` }))} max={Math.max(...d.topCost.map((u) => u.cost), 1)} color={theme.palette.error.main} onClick={(r) => navigate(`/erp/fleet/vehicles/${r.key}?tab=costs`)} />
                  </Section>
                </Grid>
              )}
              <Grid size={{ xs: 12, md: money ? 6 : 6 }}>
                <Section title="Coming up" subtitle="Next planned trips" pad={0}>
                  {!d.upcomingTrips.length ? <Typography variant="body2" color="text.secondary" sx={{ p: 2.5 }}>No trips are planned.</Typography> : d.upcomingTrips.map((t) => (
                    <Stack key={t.id} direction="row" spacing={1.5} alignItems="center" onClick={() => navigate('/erp/fleet/trips')} sx={{ px: 2.5, py: 1.1, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                      <PlateBadge vehicle={t.vehicle} size="sm" />
                      <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={700} noWrap>{t.title || 'Trip'}</Typography><Typography variant="caption" color="text.secondary">{fmtDateTime(t.planned_start)} · {personName(t.driver) || 'No driver'}</Typography></Box>
                    </Stack>
                  ))}
                </Section>
              </Grid>
              {d.idle.length > 0 && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <Section title="Idle vehicles" subtitle="Available but no trip in the last 7 days">
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {d.idle.map((v) => <Chip key={v.id} label={`${v.code} · ${v.plate}`} onClick={() => navigate(`/erp/fleet/vehicles/${v.id}`)} variant="outlined" />)}
                    </Stack>
                  </Section>
                </Grid>
              )}
            </Grid>
          </Box>
        )}
      </Box>
    </PageContainer>
  );
};

export default FleetDashboard;
