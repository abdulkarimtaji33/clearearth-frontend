import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, InputAdornment, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconLayoutGrid, IconList, IconPlus, IconSearch, IconTruck, IconTool, IconUser } from '@tabler/icons-react';
import { useNavigate, useSearchParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import VehicleDialog from './VehicleDialog';
import {
  HealthRing, PageHeader, PapersChip, PlateBadge, StatusChip, VEHICLE_STATUS, fmtDate, fmtKm, personName, useDebounced, useFleetMeta,
} from './fleetShared';

const VehicleCard = ({ v, onOpen }) => {
  const theme = useTheme();
  const accent = theme.palette[VEHICLE_STATUS[v.status]?.color === 'default' ? 'grey' : VEHICLE_STATUS[v.status]?.color || 'primary']?.main || theme.palette.primary.main;
  return (
    <Paper
      variant="outlined" onClick={onOpen} role="button"
      sx={{ borderRadius: 3, overflow: 'hidden', cursor: 'pointer', transition: 'box-shadow .15s, transform .15s', borderTop: `3px solid ${accent}`, '&:hover': { boxShadow: 4, transform: 'translateY(-2px)' }, opacity: v.status === 'retired' ? 0.6 : 1 }}
    >
      <Box sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="flex-start">
          <Avatar variant="rounded" src={v.photo_url || undefined} sx={{ width: 64, height: 64, bgcolor: alpha(accent, 0.12), color: accent, borderRadius: 2 }}>
            <IconTruck size={30} />
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
              <Box sx={{ minWidth: 0 }}>
                <PlateBadge vehicle={v} size="sm" />
                <Typography variant="body2" fontWeight={700} noWrap sx={{ mt: 0.75 }}>{[v.make, v.model].filter(Boolean).join(' ') || v.vehicle_type || 'Vehicle'}{v.year ? ` · ${v.year}` : ''}</Typography>
                <Typography variant="caption" color="text.secondary">{v.code}{v.vehicle_type ? ` · ${v.vehicle_type}` : ''}</Typography>
              </Box>
              <HealthRing health={v.health} size={42} />
            </Stack>
          </Box>
        </Stack>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
          <StatusChip status={v.status} />
          <PapersChip state={v.papers} />
          {v.nextService && (
            <Tooltip title={`${v.nextService.name}${v.nextService.estimatedDate ? ` — about ${fmtDate(v.nextService.estimatedDate)}` : ''}`}>
              <Chip size="small" icon={<IconTool size={14} />} variant={v.nextService.status === 'ok' ? 'outlined' : 'filled'} color={v.nextService.status === 'overdue' ? 'error' : v.nextService.status === 'soon' ? 'warning' : 'default'} label={v.nextService.status === 'overdue' ? 'Service overdue' : v.nextService.status === 'soon' ? 'Service soon' : 'Service ok'} sx={{ fontWeight: 700 }} />
            </Tooltip>
          )}
        </Stack>
      </Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1.1, bgcolor: alpha(theme.palette.text.primary, 0.03), borderTop: '1px solid', borderColor: 'divider' }}>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
          <IconUser size={15} />
          <Typography variant="caption" fontWeight={600} noWrap>{personName(v.currentTrip?.driver) || personName(v.defaultDriver) || 'No driver set'}</Typography>
        </Stack>
        <Typography variant="caption" fontWeight={700} color="text.secondary">{fmtKm(v.odometer)}</Typography>
      </Stack>
    </Paper>
  );
};

const VehicleList = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const meta = useFleetMeta();
  const [data, setData] = useState({ vehicles: [], summary: { byStatus: {}, all: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const query = useDebounced(search.trim());
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [papers, setPapers] = useState('');
  const [health, setHealth] = useState('');
  const [baseId, setBaseId] = useState('');
  const [view, setView] = useState(() => localStorage.getItem('fleet.vehicleView') || 'cards');
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(params.get('add') === '1');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/fleet/vehicles', { search: query, status, type, papers, health, baseId });
      setData(res.data || { vehicles: [], summary: { byStatus: {}, all: 0 } });
    } catch (e) {
      setError(e.message || 'Could not load vehicles');
    } finally {
      setLoading(false);
    }
  }, [query, status, type, papers, health, baseId]);

  useEffect(() => { load(); }, [load]);

  const counts = data.summary?.byStatus || {};
  const tiles = [{ key: '', label: 'All vehicles', n: data.summary?.all || 0, color: 'primary' }, ...Object.entries(VEHICLE_STATUS).map(([key, s]) => ({ key, label: s.label, n: counts[key] || 0, color: s.color === 'default' ? 'secondary' : s.color }))];
  const types = useMemo(() => (meta?.lookups?.vehicle_type || []).map((t) => ({ value: t.name, label: t.name })), [meta]);
  const chips = [
    type && { key: 'type', label: 'Type', value: type, onDelete: () => setType('') },
    papers && { key: 'papers', label: 'Papers', value: { expired: 'Expired', soon: 'Expiring soon', ok: 'Valid', none: 'None recorded' }[papers], onDelete: () => setPapers('') },
    health && { key: 'health', label: 'Health', value: { good: 'Good', attention: 'Needs attention', critical: 'Critical' }[health], onDelete: () => setHealth('') },
    baseId && { key: 'base', label: 'Parked at', value: (meta?.facilities || []).find((f) => String(f.id) === String(baseId))?.name || baseId, onDelete: () => setBaseId('') },
  ].filter(Boolean);
  const filtered = Boolean(query || status || chips.length);

  return (
    <PageContainer title="Vehicles">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Vehicles"
          subtitle="Every vehicle with its papers, service status and health at a glance."
          actions={hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setAdding(true)} sx={{ borderRadius: 2, fontWeight: 700 }}>Add vehicle</Button>}
        />

        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(6, 1fr)' }, mb: 2.5 }}>
          {tiles.map((t) => {
            const on = status === t.key;
            const color = theme.palette[t.color]?.main || theme.palette.primary.main;
            return (
              <Paper key={t.key || 'all'} component="button" type="button" variant="outlined" onClick={() => setStatus(t.key)} aria-pressed={on}
                sx={{ p: 1.75, borderRadius: 3, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit', borderColor: on ? color : 'divider', borderWidth: on ? 2 : 1, bgcolor: on ? alpha(color, 0.08) : 'background.paper' }}>
                <Typography variant="h4" fontWeight={800} sx={{ color }}>{t.n}</Typography>
                <Typography variant="body2" fontWeight={700} color="text.secondary">{t.label}</Typography>
              </Paper>
            );
          })}
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ p: 2, pb: 0.5 }}>
            <TextField
              fullWidth size="small" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by plate, code, make, model or chassis number"
              InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={18} /></InputAdornment> }}
            />
            <ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => { if (v) { setView(v); localStorage.setItem('fleet.vehicleView', v); } }}>
              <ToggleButton value="cards" aria-label="Cards"><IconLayoutGrid size={18} /></ToggleButton>
              <ToggleButton value="table" aria-label="Table"><IconList size={18} /></ToggleButton>
            </ToggleButtonGroup>
          </Stack>
          <FilterPanel chips={chips} onClearAll={() => { setType(''); setPapers(''); setHealth(''); setBaseId(''); }}>
            <FilterGroup label="Vehicle">
              <FilterSelect label="Type" width="100%" value={type} onChange={setType} options={types} />
              <FilterSelect label="Papers" width="100%" value={papers} onChange={setPapers} options={[{ value: 'expired', label: 'Expired' }, { value: 'soon', label: 'Expiring soon' }, { value: 'ok', label: 'Valid' }, { value: 'none', label: 'None recorded' }]} />
              <FilterSelect label="Health" width="100%" value={health} onChange={setHealth} options={[{ value: 'good', label: 'Good (85+)' }, { value: 'attention', label: 'Needs attention' }, { value: 'critical', label: 'Critical' }]} />
              <FilterSelect label="Parked at" width="100%" value={baseId} onChange={setBaseId} options={(meta?.facilities || []).map((f) => ({ value: f.id, label: f.name }))} />
            </FilterGroup>
          </FilterPanel>

          {loading && !data.vehicles.length ? (
            <Box sx={{ py: 8, textAlign: 'center' }}><CircularProgress size={28} /></Box>
          ) : !data.vehicles.length ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <IconTruck size={40} stroke={1.4} />
              <Typography fontWeight={800} mt={1}>{filtered ? 'No vehicle matches your search' : 'No vehicles yet'}</Typography>
              {!filtered && hasPermission('fleet.create') && <Button sx={{ mt: 1.5, borderRadius: 2 }} variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setAdding(true)}>Add your first vehicle</Button>}
            </Box>
          ) : view === 'cards' ? (
            <Box sx={{ p: 2, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)', xl: 'repeat(4, 1fr)' }, opacity: loading ? 0.6 : 1 }}>
              {data.vehicles.map((v) => <VehicleCard key={v.id} v={v} onOpen={() => navigate(`/erp/fleet/vehicles/${v.id}`)} />)}
            </Box>
          ) : (
            <TableContainer sx={{ opacity: loading ? 0.6 : 1 }}>
              <Table>
                <TableHead>
                  <TableRow>{['Vehicle', 'Plate', 'Status', 'Papers', 'Next service', 'Driver', 'Odometer', 'Health'].map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow>
                </TableHead>
                <TableBody>
                  {data.vehicles.map((v) => (
                    <TableRow key={v.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/erp/fleet/vehicles/${v.id}`)}>
                      <TableCell><Typography variant="body2" fontWeight={800}>{v.code}</Typography><Typography variant="caption" color="text.secondary">{[v.make, v.model].filter(Boolean).join(' ') || v.vehicle_type || '—'}</Typography></TableCell>
                      <TableCell><PlateBadge vehicle={v} size="sm" /></TableCell>
                      <TableCell><StatusChip status={v.status} /></TableCell>
                      <TableCell><PapersChip state={v.papers} /></TableCell>
                      <TableCell>{v.nextService ? <Box><Typography variant="body2" fontWeight={600}>{v.nextService.name}</Typography><Typography variant="caption" color={v.nextService.status === 'overdue' ? 'error.main' : 'text.secondary'}>{v.nextService.status === 'overdue' ? 'Overdue' : v.nextService.estimatedDate ? fmtDate(v.nextService.estimatedDate) : '—'}</Typography></Box> : '—'}</TableCell>
                      <TableCell>{personName(v.currentTrip?.driver) || personName(v.defaultDriver) || '—'}</TableCell>
                      <TableCell>{fmtKm(v.odometer)}</TableCell>
                      <TableCell><HealthRing health={v.health} size={36} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      </Box>
      <VehicleDialog open={adding} onClose={() => { setAdding(false); if (params.get('add')) setParams({}); }} onSaved={(v) => { setAdding(false); navigate(`/erp/fleet/vehicles/${v.id}`); }} />
    </PageContainer>
  );
};

export default VehicleList;
