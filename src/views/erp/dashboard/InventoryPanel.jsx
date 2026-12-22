import React, { useEffect, useState } from 'react';
import { Box, Typography, Stack, Paper, Grid, Chip, Button, Skeleton, Tooltip } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconBoxSeam, IconClockHour4, IconLock, IconTruckLoading, IconArrowRight, IconMapPin, IconPackages } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import apiService from '../../../services/api';
import { InventoryDashboardContent } from '../warehouse/InventoryDashboard';

const FINAL = ['sold', 'transferred', 'disposed', 'destroyed'];
const STATUS_HUE = {
  inspection_pending: 'warning', inspected: 'info', in_refurbishment: 'primary', in_dismantling: 'primary', in_recycling: 'primary', ready_for_sale: 'success', for_destruction: 'error',
};

const Tile = ({ icon, label, value, color, hint, onClick }) => {
  const theme = useTheme();
  const c = theme.palette[color] || theme.palette.primary;
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{ p: 2, borderRadius: 3, height: '100%', cursor: onClick ? 'pointer' : 'default', transition: 'all .15s', '&:hover': onClick ? { borderColor: c.main, bgcolor: alpha(c.main, 0.04), transform: 'translateY(-1px)' } : undefined }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box sx={{ width: 42, height: 42, borderRadius: 2.5, bgcolor: alpha(c.main, 0.12), color: c.main, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</Box>
        <Box minWidth={0}>
          <Typography variant="h5" fontWeight={900} lineHeight={1.1}>{value}</Typography>
          <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.66rem' }}>{label}</Typography>
          {hint && <Typography variant="caption" color="text.disabled" display="block" noWrap>{hint}</Typography>}
        </Box>
      </Stack>
    </Paper>
  );
};

/** Inventory (material tracking) overview for the Operations dashboard. Renders nothing if the user cannot see it. */
const InventoryPanel = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [s, setS] = useState(undefined);

  useEffect(() => {
    let alive = true;
    apiService.get('/warehouse/summary').then((r) => { if (alive) setS(r?.data || null); }).catch(() => { if (alive) setS(null); });
    return () => { alive = false; };
  }, []);

  if (s === null) return null;
  const open = () => navigate('/erp/warehouse');
  const live = (s?.byStatus || []).filter((x) => !FINAL.includes(x.status)).sort((a, b) => b.count - a.count);
  const liveTotal = live.reduce((n, x) => n + x.count, 0);
  const locations = [...(s?.byLocation || [])].sort((a, b) => b.count - a.count).slice(0, 5);
  const maxLoc = Math.max(1, ...locations.map((l) => l.count));

  return (
    <Paper elevation={0} sx={{ borderRadius: 3, border: '1px solid', borderColor: 'divider', overflow: 'hidden', mb: 3.5 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <IconPackages size={18} color={theme.palette.primary.main} />
          <Typography variant="subtitle1" fontWeight={800}>Inventory</Typography>
          {s && <Chip size="small" label={`${s.inStock} in stock`} color="primary" sx={{ fontWeight: 700, height: 22 }} />}
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="contained" onClick={() => navigate('/erp/warehouse/dashboard')} sx={{ borderRadius: 2 }}>Full inventory dashboard</Button>
          <Button size="small" endIcon={<IconArrowRight size={14} />} onClick={open} sx={{ borderRadius: 2 }}>Material tracking</Button>
        </Stack>
      </Stack>
      <Box sx={{ p: 2.5 }}>
        {s === undefined ? (
          <Grid container spacing={2}>{[0, 1, 2, 3].map((i) => <Grid key={i} size={{ xs: 12, sm: 6, md: 3 }}><Skeleton variant="rounded" height={76} /></Grid>)}</Grid>
        ) : (
          <>
            <Grid container spacing={2} mb={2.5}>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}><Tile icon={<IconBoxSeam size={22} />} label="Item batches in stock" value={s.inStock} color="primary" hint={`${s.receivedToday} received today`} onClick={open} /></Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}><Tile icon={<IconClockHour4 size={22} />} label="Awaiting inspection" value={s.pendingInspection} color="warning" onClick={open} /></Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}><Tile icon={<IconLock size={22} />} label="On customer hold" value={s.blocked} color={s.blocked ? 'error' : 'success'} onClick={open} /></Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}><Tile icon={<IconTruckLoading size={22} />} label="Sold this month" value={s.soldThisMonth} color="success" hint="gatepass sales" onClick={() => navigate('/erp/outbound')} /></Grid>
            </Grid>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 7 }}>
                <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>Where the stock is in the process</Typography>
                {liveTotal === 0 ? (
                  <Typography variant="body2" color="text.secondary" mt={1}>Nothing in stock.</Typography>
                ) : (
                  <>
                    <Stack direction="row" sx={{ height: 12, borderRadius: 6, overflow: 'hidden', mt: 1.25, bgcolor: 'action.hover' }}>
                      {live.map((x) => (
                        <Tooltip key={x.status} title={`${x.label}: ${x.count}`}>
                          <Box sx={{ width: `${(x.count / liveTotal) * 100}%`, bgcolor: theme.palette[STATUS_HUE[x.status] || 'primary'].main, '&:not(:last-child)': { borderRight: '2px solid', borderColor: 'background.paper' } }} />
                        </Tooltip>
                      ))}
                    </Stack>
                    <Stack direction="row" flexWrap="wrap" gap={1} mt={1.5}>
                      {live.map((x) => (
                        <Chip key={x.status} size="small" onClick={open} label={`${x.label} · ${x.count}`} variant="outlined" color={STATUS_HUE[x.status] || 'primary'} sx={{ fontWeight: 700 }} />
                      ))}
                    </Stack>
                  </>
                )}
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>By storage location</Typography>
                {locations.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" mt={1}>No stock in any location.</Typography>
                ) : (
                  <Stack spacing={1.1} mt={1.25}>
                    {locations.map((l) => (
                      <Box key={l.location}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center">
                          <Stack direction="row" spacing={0.5} alignItems="center" minWidth={0}>
                            <IconMapPin size={13} color={theme.palette.text.disabled} />
                            <Typography variant="body2" fontWeight={600} noWrap>{l.location}</Typography>
                          </Stack>
                          <Typography variant="body2" fontWeight={800}>{l.count}</Typography>
                        </Stack>
                        <Box sx={{ height: 5, borderRadius: 3, bgcolor: 'action.hover', mt: 0.5 }}>
                          <Box sx={{ height: '100%', width: `${(l.count / maxLoc) * 100}%`, borderRadius: 3, bgcolor: 'primary.main', opacity: 0.75 }} />
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Grid>
            </Grid>
          </>
        )}
      </Box>
      <Box sx={{ px: 2.5, pb: 2.5, pt: 2.5, borderTop: '1px solid', borderColor: 'divider' }}>
        <InventoryDashboardContent />
      </Box>
    </Paper>
  );
};

export default InventoryPanel;
