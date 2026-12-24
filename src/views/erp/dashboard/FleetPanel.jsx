import React, { useEffect, useState } from 'react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconAlertTriangle, IconArrowRight, IconTruck } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { sevColor } from '../fleet/fleetShared';

/** A short fleet summary for the Operations dashboard. Shown only to people who can see the fleet, and only when there are vehicles. */
const FleetPanel = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const allowed = hasPermission('fleet.read');
  const [d, setD] = useState(null);

  useEffect(() => {
    if (!allowed) return;
    apiService.get('/fleet/dashboard', { days: 30 }).then((r) => setD(r.data)).catch(() => {});
  }, [allowed]);

  if (!allowed || !d || !d.kpis.fleet) return null;
  const k = d.kpis;
  const tiles = [['Available', k.available, 'success'], ['On a trip', k.on_trip, 'info'], ['In the workshop', k.in_service, 'warning'], ['Out of service', k.out_of_service, 'error']];
  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, mb: 3, overflow: 'hidden' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} alignItems="center"><IconTruck size={20} /><Typography variant="subtitle1" fontWeight={800}>Fleet</Typography></Stack>
        <Button size="small" endIcon={<IconArrowRight size={15} />} onClick={() => navigate('/erp/fleet')} sx={{ textTransform: 'none', fontWeight: 700 }}>Open fleet dashboard</Button>
      </Stack>
      <Box sx={{ p: 2.5 }}>
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
          {tiles.map(([l, n, c]) => (
            <Box key={l} onClick={() => navigate('/erp/fleet/vehicles')} sx={{ p: 1.5, borderRadius: 2, cursor: 'pointer', bgcolor: alpha(theme.palette[c].main, 0.08) }}>
              <Typography variant="h4" fontWeight={900} sx={{ color: `${c}.main` }}>{n}</Typography>
              <Typography variant="caption" fontWeight={700} color="text.secondary">{l}</Typography>
            </Box>
          ))}
        </Box>
        {d.alerts.length > 0 && (
          <Stack spacing={0.75} sx={{ mt: 2 }}>
            {d.alerts.slice(0, 4).map((a) => (
              <Stack key={a.key || a.title + a.detail} direction="row" spacing={1} alignItems="center" onClick={() => navigate(a.link)} sx={{ cursor: 'pointer', '&:hover': { opacity: 0.8 } }}>
                <IconAlertTriangle size={16} color={theme.palette[sevColor[a.severity] || 'info'].main} />
                <Typography variant="body2" fontWeight={700} sx={{ flex: 1 }} noWrap>{a.title} <Typography component="span" variant="body2" color="text.secondary">· {a.detail}</Typography></Typography>
              </Stack>
            ))}
            {d.alerts.length > 4 && <Chip size="small" label={`${d.alerts.length - 4} more`} onClick={() => navigate('/erp/fleet')} sx={{ alignSelf: 'flex-start' }} />}
          </Stack>
        )}
      </Box>
    </Paper>
  );
};

export default FleetPanel;
