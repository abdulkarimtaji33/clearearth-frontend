import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, CircularProgress, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, IconButton, Link,
  MenuItem, Paper, Stack, Switch, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconAlertTriangle, IconArrowRight, IconBulb, IconCheck, IconChevronLeft, IconChevronRight, IconPencil, IconPlayerPlay, IconPlus, IconX } from '@tabler/icons-react';
import { useNavigate, useSearchParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { VehicleSelect, useVehicleOptions } from './FuelPage';
import {
  HealthRing, PURPOSES, PageHeader, PlateBadge, ReasonDialog, StatusChip, TRIP_STATUS, errText, fmtDate, fmtDateTime, fmtKm, fmtNum, localInput, personName, todayStr, useDebounced,
} from './fleetShared';

const PURPOSE_COLOR = { pickup: 'primary', outbound: 'warning', transfer: 'info', other: 'secondary' };

/* ───────────────────────── Plan / edit a trip ───────────────────────── */

export const TripDialog = ({ open, onClose, onSaved, trip, vehicleId: fixedVehicleId, defaults }) => {
  const vehicles = useVehicleOptions();
  const editing = Boolean(trip?.id);
  const [f, setF] = useState({});
  const [drivers, setDrivers] = useState([]);
  const [check, setCheck] = useState(null);
  const [override, setOverride] = useState('');
  const [suggestions, setSuggestions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError(''); setOverride(''); setSuggestions(null); setCheck(null);
    const start = new Date(); start.setHours(start.getHours() + 1, 0, 0, 0);
    const end = new Date(start.getTime() + 4 * 3600000);
    setF(editing ? {
      vehicleId: trip.vehicle_id, driverId: trip.driver_id || '', purpose: trip.purpose, title: trip.title || '', fromLocation: trip.from_location || '', toLocation: trip.to_location || '',
      plannedStart: trip.planned_start ? localInput(trip.planned_start) : '', plannedEnd: trip.planned_end ? localInput(trip.planned_end) : '', loadQty: trip.load_qty || '', notes: trip.notes || '',
    } : { vehicleId: fixedVehicleId || '', driverId: '', purpose: 'pickup', title: '', fromLocation: '', toLocation: '', plannedStart: localInput(start), plannedEnd: localInput(end), loadQty: '', notes: '', ...(defaults || {}) });
    apiService.get('/fleet/drivers').then((r) => setDrivers(r.data || [])).catch(() => {});
  }, [open, trip, editing, fixedVehicleId, defaults]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const locked = editing && trip.status !== 'planned';
  const body = useMemo(() => ({ vehicleId: f.vehicleId, driverId: f.driverId || null, plannedStart: f.plannedStart, plannedEnd: f.plannedEnd || null, exceptTripId: editing ? trip.id : null }), [f.vehicleId, f.driverId, f.plannedStart, f.plannedEnd, editing, trip]);
  const watched = useDebounced(JSON.stringify(body), 350);

  useEffect(() => {
    if (!open || locked) return;
    const b = JSON.parse(watched);
    if (!b.vehicleId || !b.plannedStart) { setCheck(null); return; }
    apiService.post('/fleet/trips/check', b).then((r) => setCheck(r.data)).catch((e) => setCheck({ blocking: [], warnings: [], conflicts: [], error: errText(e) }));
  }, [watched, open, locked]);

  const pickVehicle = (id) => {
    const v = vehicles.find((x) => x.id === id);
    setF((p) => ({ ...p, vehicleId: id, driverId: p.driverId || v?.default_driver_id || '' }));
  };

  const suggest = async () => {
    try {
      const res = await apiService.post('/fleet/trips/suggest', { plannedStart: f.plannedStart, plannedEnd: f.plannedEnd || undefined, date: (f.plannedStart || '').slice(0, 10), driverId: f.driverId || undefined, qty: parseFloat(f.loadQty) || undefined, uom: /ton|mt/i.test(f.loadQty) ? 'ton' : 'kg', exceptTripId: editing ? trip.id : undefined });
      setSuggestions(res.data || []);
    } catch (e) { setError(errText(e)); }
  };

  const save = async () => {
    setBusy(true); setError('');
    try {
      const payload = { ...f, driverId: f.driverId || null, plannedEnd: f.plannedEnd || null, overrideReason: override || undefined };
      const res = editing ? await apiService.put(`/fleet/trips/${trip.id}`, payload) : await apiService.post('/fleet/trips', payload);
      onSaved(res.data);
    } catch (e) { setError(errText(e, 'Could not save the trip')); } finally { setBusy(false); }
  };

  const blocked = check?.blocking?.length > 0;
  const conflicted = check?.conflicts?.length > 0;
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{editing ? 'Edit trip' : 'Plan a trip'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 8 }}><VehicleSelect required options={vehicles} value={f.vehicleId} onChange={pickVehicle} disabled={Boolean(fixedVehicleId) || locked} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Button fullWidth variant="outlined" startIcon={<IconBulb size={17} />} onClick={suggest} disabled={locked || !f.plannedStart} sx={{ height: 40, borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Suggest vehicle</Button>
          </Grid>
          <Grid size={12}>
            <Collapse in={Boolean(suggestions)}>
              <Paper variant="outlined" sx={{ borderRadius: 2, maxHeight: 250, overflow: 'auto' }}>
                {(suggestions || []).map((s) => (
                  <Box key={s.vehicle.id} onClick={() => { pickVehicle(s.vehicle.id); setSuggestions(null); }} sx={{ p: 1.25, cursor: 'pointer', borderBottom: '1px solid', borderColor: 'divider', opacity: s.ok ? 1 : 0.6, '&:hover': { bgcolor: 'action.hover' } }}>
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <PlateBadge vehicle={s.vehicle} size="sm" />
                      <Typography variant="body2" fontWeight={700} sx={{ flex: 1 }}>{s.vehicle.code} {s.vehicle.make ? `· ${s.vehicle.make} ${s.vehicle.model || ''}` : ''}</Typography>
                      <HealthRing health={s.health} size={30} />
                    </Stack>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                      {s.reasons.map((r, i) => <Chip key={i} size="small" variant="outlined" color={r.type === 'block' ? 'error' : r.type === 'warn' ? 'warning' : r.type === 'good' ? 'success' : 'default'} label={r.text} />)}
                      {!s.reasons.length && <Chip size="small" variant="outlined" color="success" label="Free for this time" />}
                    </Stack>
                  </Box>
                ))}
              </Paper>
            </Collapse>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <Autocomplete size="small" options={drivers} disabled={locked} value={drivers.find((d) => d.id === Number(f.driverId)) || null} getOptionLabel={(d) => personName(d)} isOptionEqualToValue={(a, b) => a.id === b.id} onChange={(_, d) => setF((p) => ({ ...p, driverId: d ? d.id : '' }))} renderInput={(p) => <TextField {...p} label="Driver" />} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select size="small" fullWidth label="Purpose" value={f.purpose || 'pickup'} onChange={set('purpose')} disabled={locked}>
              {Object.entries(PURPOSES).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={12}><TextField size="small" fullWidth label="Title" value={f.title || ''} onChange={set('title')} disabled={locked} placeholder="Pickup at Al Quoz warehouse" /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="From" value={f.fromLocation || ''} onChange={set('fromLocation')} disabled={locked} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="To" value={f.toLocation || ''} onChange={set('toLocation')} disabled={locked} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth required type="datetime-local" label="Starts" value={f.plannedStart || ''} onChange={set('plannedStart')} InputLabelProps={{ shrink: true }} disabled={locked} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth type="datetime-local" label="Ends" value={f.plannedEnd || ''} onChange={set('plannedEnd')} InputLabelProps={{ shrink: true }} disabled={locked} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="Load" value={f.loadQty || ''} onChange={set('loadQty')} placeholder="e.g. 800 kg" helperText="Used to suggest a vehicle that fits" /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="Notes" value={f.notes || ''} onChange={set('notes')} /></Grid>
        </Grid>

        {check && !locked && (
          <Stack spacing={1} sx={{ mt: 2 }}>
            {check.conflicts.map((c, i) => <Alert key={`c${i}`} severity="error" icon={<IconAlertTriangle size={18} />} sx={{ borderRadius: 2, py: 0 }}>{c.text}</Alert>)}
            {check.blocking.map((c, i) => <Alert key={`b${i}`} severity="error" icon={<IconAlertTriangle size={18} />} sx={{ borderRadius: 2, py: 0 }}>{c.text}</Alert>)}
            {check.warnings.map((c, i) => <Alert key={`w${i}`} severity="warning" sx={{ borderRadius: 2, py: 0 }}>{c.text}</Alert>)}
            {!conflicted && !blocked && !check.warnings.length && !check.error && <Alert severity="success" sx={{ borderRadius: 2, py: 0 }}>Vehicle and driver are free and their papers are valid.</Alert>}
            {blocked && !conflicted && (
              <TextField size="small" fullWidth label="Manager override reason" value={override} onChange={(e) => setOverride(e.target.value)} helperText="Required to send this vehicle or driver out despite the problems above. It is recorded in the vehicle history." />
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || !f.vehicleId || !f.plannedStart || conflicted || (blocked && !override.trim())} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save trip' : blocked ? 'Plan with override' : 'Plan trip'}</Button>
      </DialogActions>
    </Dialog>
  );
};

/* ───────────────────────── Start / complete ───────────────────────── */

const OdometerDialog = ({ open, mode, trip, onClose, onDone }) => {
  const [odo, setOdo] = useState('');
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open || !trip) return;
    setError(''); setQty(trip.load_qty || '');
    setOdo(mode === 'start' ? (trip.vehicle?.odometer ?? '') : (trip.end_odometer ?? ''));
  }, [open, trip, mode]);
  const go = async () => {
    setBusy(true); setError('');
    try {
      const res = mode === 'start'
        ? await apiService.post(`/fleet/trips/${trip.id}/start`, { startOdometer: odo })
        : await apiService.post(`/fleet/trips/${trip.id}/complete`, { endOdometer: odo, loadQty: qty });
      onDone(res.data);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{mode === 'start' ? 'Start trip' : 'Complete trip'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" mb={2}>{trip?.title || 'Trip'}{trip?.vehicle ? ` · ${trip.vehicle.code}` : ''}</Typography>
        <Stack spacing={1.5}>
          <TextField autoFocus size="small" fullWidth label={mode === 'start' ? 'Odometer now (km)' : 'Odometer at the end (km)'} value={odo} onChange={(e) => setOdo(e.target.value)} helperText={mode === 'complete' && trip?.start_odometer != null ? `Started at ${fmtNum(trip.start_odometer)} km` : undefined} />
          {mode === 'complete' && <TextField size="small" fullWidth label="Load carried" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 800 kg" />}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={go} disabled={busy || odo === ''} sx={{ borderRadius: 2, fontWeight: 700 }}>{mode === 'start' ? 'Start' : 'Complete'}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Everything you can do with a trip, used from the list and the board. */
const useTripActions = (reload, setError) => {
  const [dialog, setDialog] = useState(null); // { type, trip }
  const open = (type, trip) => setDialog({ type, trip });
  const close = () => setDialog(null);
  const node = (
    <>
      <OdometerDialog open={dialog?.type === 'start' || dialog?.type === 'complete'} mode={dialog?.type} trip={dialog?.trip} onClose={close} onDone={() => { close(); reload(); }} />
      <ReasonDialog open={dialog?.type === 'cancel'} title="Cancel this trip" text={dialog?.trip?.title} confirmLabel="Cancel trip" required={false}
        onClose={close} onConfirm={async (reason) => { try { await apiService.post(`/fleet/trips/${dialog.trip.id}/cancel`, { reason }); close(); reload(); } catch (e) { setError(errText(e)); close(); } }} />
      <TripDialog open={dialog?.type === 'edit'} trip={dialog?.trip} onClose={close} onSaved={() => { close(); reload(); }} />
    </>
  );
  return { open, node };
};

const TripActions = ({ t, canEdit, act }) => {
  if (!canEdit) return null;
  return (
    <Stack direction="row" spacing={0.5} justifyContent="flex-end" onClick={(e) => e.stopPropagation()}>
      {t.status === 'planned' && <Button size="small" startIcon={<IconPlayerPlay size={15} />} onClick={() => act.open('start', t)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Start</Button>}
      {(t.status === 'planned' || t.status === 'in_progress') && <Button size="small" color="success" startIcon={<IconCheck size={15} />} onClick={() => act.open('complete', t)} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Complete</Button>}
      {t.status !== 'cancelled' && <Tooltip title={t.odometerMissing ? 'Add the odometer readings' : 'Edit'}><IconButton size="small" color={t.odometerMissing ? 'warning' : 'default'} onClick={() => act.open('edit', t)}><IconPencil size={16} /></IconButton></Tooltip>}
      {(t.status === 'planned' || t.status === 'in_progress') && <Tooltip title="Cancel trip"><IconButton size="small" color="error" onClick={() => act.open('cancel', t)}><IconX size={16} /></IconButton></Tooltip>}
    </Stack>
  );
};

/* ───────────────────────── List ───────────────────────── */

export const TripList = ({ vehicleId, reloadKey = 0, onChanged }) => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [params] = useSearchParams();
  const vehicles = useVehicleOptions();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [status, setStatus] = useState('');
  const [purpose, setPurpose] = useState('');
  const [vId, setVId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [missing, setMissing] = useState(params.get('missing') === 'odometer');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/fleet/trips', { page: page + 1, pageSize: missing ? 100 : pageSize, vehicleId: vehicleId || vId, status, purpose, from, to, search: q });
      let list = res.data || [];
      if (missing) list = list.filter((t) => t.odometerMissing);
      setRows(list); setTotal(missing ? list.length : (res.pagination?.totalItems || 0));
    } catch (e) { setError(errText(e, 'Could not load trips')); } finally { setLoading(false); }
  }, [page, pageSize, vehicleId, vId, status, purpose, from, to, q, missing]);
  useEffect(() => { load(); }, [load, reloadKey]);
  const reload = () => { load(); onChanged?.(); };
  const act = useTripActions(reload, setError);
  const canEdit = hasPermission('fleet.update');

  const chips = [
    !vehicleId && vId && { key: 'v', label: 'Vehicle', value: vehicles.find((v) => v.id === Number(vId))?.code || vId, onDelete: () => setVId('') },
    status && { key: 's', label: 'Status', value: TRIP_STATUS[status].label, onDelete: () => setStatus('') },
    purpose && { key: 'p', label: 'Purpose', value: PURPOSES[purpose], onDelete: () => setPurpose('') },
    from && { key: 'f', label: 'From', value: from, onDelete: () => setFrom('') },
    to && { key: 't', label: 'To', value: to, onDelete: () => setTo('') },
    missing && { key: 'm', label: 'Show', value: 'Missing odometer', onDelete: () => setMissing(false) },
  ].filter(Boolean);
  const head = [!vehicleId && 'Vehicle', 'Trip', 'When', 'Driver', 'Distance', 'Status', ''].filter(Boolean);

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, pb: 0.5 }}><TextField size="small" fullWidth value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search trip, place, vehicle or plate" /></Box>
        <FilterPanel chips={chips} onClearAll={() => { setStatus(''); setPurpose(''); setVId(''); setFrom(''); setTo(''); setMissing(false); setPage(0); }}>
          <FilterGroup label="Trips">
            {!vehicleId && <FilterSelect label="Vehicle" width="100%" value={vId} onChange={(v) => { setVId(v); setPage(0); }} options={vehicles.map((v) => ({ value: v.id, label: `${v.code} · ${v.plate_number}` }))} />}
            <FilterSelect label="Status" width="100%" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={Object.entries(TRIP_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
            <FilterSelect label="Purpose" width="100%" value={purpose} onChange={(v) => { setPurpose(v); setPage(0); }} options={Object.entries(PURPOSES).map(([value, label]) => ({ value, label }))} />
            <TextField label="From" type="date" size="small" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
            <TextField label="To" type="date" size="small" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
            <FormControlLabel control={<Switch checked={missing} onChange={(e) => setMissing(e.target.checked)} />} label="Missing odometer" />
          </FilterGroup>
        </FilterPanel>
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow>{head.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><CircularProgress size={26} /></TableCell></TableRow>}
              {!loading && !rows.length && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>No trips</Typography></TableCell></TableRow>}
              {!loading && rows.map((t) => (
                <TableRow key={t.id} hover>
                  {!vehicleId && <TableCell><Link component="button" underline="hover" onClick={() => navigate(`/erp/fleet/vehicles/${t.vehicle_id}`)}><Typography variant="body2" fontWeight={800}>{t.vehicle?.code}</Typography></Link><Typography variant="caption" color="text.secondary" display="block">{t.vehicle?.plate_number}</Typography></TableCell>}
                  <TableCell>
                    <Stack direction="row" spacing={0.75} alignItems="center"><Chip size="small" variant="outlined" color={PURPOSE_COLOR[t.purpose]} label={PURPOSES[t.purpose]} /><Typography variant="body2" fontWeight={700}>{t.title || '—'}</Typography></Stack>
                    {(t.from_location || t.to_location) && <Typography variant="caption" color="text.secondary" display="flex" alignItems="center" gap={0.5}>{t.from_location}{t.from_location && t.to_location && <IconArrowRight size={12} />}{t.to_location}</Typography>}
                  </TableCell>
                  <TableCell>{fmtDateTime(t.actual_start || t.planned_start)}{(t.actual_end || t.planned_end) && <Typography variant="caption" color="text.secondary" display="block">to {fmtDateTime(t.actual_end || t.planned_end)}</Typography>}</TableCell>
                  <TableCell>{personName(t.driver) || '—'}</TableCell>
                  <TableCell>{t.distance_km != null ? fmtKm(t.distance_km) : t.odometerMissing ? <Chip size="small" color="warning" variant="outlined" label="Add odometer" onClick={() => act.open('edit', t)} /> : '—'}{t.load_qty && <Typography variant="caption" color="text.secondary" display="block">{t.load_qty}</Typography>}</TableCell>
                  <TableCell><StatusChip map={TRIP_STATUS} status={t.status} /></TableCell>
                  <TableCell align="right"><TripActions t={t} canEdit={canEdit} act={act} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {!missing && <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />}
      </Paper>
      {act.node}
    </Box>
  );
};

/* ───────────────────────── Timeline board ───────────────────────── */

const DAY = 86400000;
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

const TimelineBoard = ({ reloadKey, onChanged }) => {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('fleet.create');
  const canEdit = hasPermission('fleet.update');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [span, setSpan] = useState(7);
  const [data, setData] = useState({ vehicles: [], trips: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [planning, setPlanning] = useState(null);
  const [detail, setDetail] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const dragging = useRef(null);

  const from = anchor;
  const to = new Date(anchor.getTime() + (span - 1) * DAY);
  const ymd = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const load = useCallback(async () => {
    setLoading(true);
    try { setError(''); const res = await apiService.get('/fleet/trips/board', { from: ymd(from), to: ymd(to) }); setData(res.data || { vehicles: [], trips: [] }); }
    catch (e) { setError(errText(e, 'Could not load the board')); } finally { setLoading(false); }
  }, [anchor, span]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, reloadKey]);
  const reload = () => { load(); onChanged?.(); };
  const act = useTripActions(reload, setError);

  const rangeStart = from.getTime();
  const rangeMs = span * DAY;
  const days = Array.from({ length: span }, (_, i) => new Date(rangeStart + i * DAY));
  const today = startOfDay(new Date()).getTime();
  const pct = (ms) => Math.max(0, Math.min(100, ((ms - rangeStart) / rangeMs) * 100));
  const barColor = (t) => (t.status === 'completed' ? theme.palette.success.main : t.status === 'in_progress' ? theme.palette.info.main : theme.palette[PURPOSE_COLOR[t.purpose] || 'primary'].main);
  const nowPct = Date.now() >= rangeStart && Date.now() <= rangeStart + rangeMs ? pct(Date.now()) : null;

  const drop = async (vehicleId) => {
    const t = dragging.current;
    dragging.current = null; setDragOver(null);
    if (!t || t.vehicle_id === vehicleId) return;
    try { await apiService.put(`/fleet/trips/${t.id}`, { vehicleId }); reload(); } catch (e) { setError(errText(e, 'Could not move the trip')); }
  };

  const clickRow = (e, v) => {
    if (!canCreate) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ms = rangeStart + ((e.clientX - rect.left) / rect.width) * rangeMs;
    const d = new Date(ms); d.setMinutes(0, 0, 0); if (d.getHours() < 6) d.setHours(8);
    const end = new Date(d.getTime() + 4 * 3600000);
    setPlanning({ vehicleId: v.id, plannedStart: localInput(d), plannedEnd: localInput(end) });
  };

  const labelW = 200;
  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
        <IconButton size="small" onClick={() => setAnchor(new Date(anchor.getTime() - span * DAY))}><IconChevronLeft size={18} /></IconButton>
        <Button size="small" variant="outlined" onClick={() => setAnchor(startOfDay(new Date()))} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Today</Button>
        <IconButton size="small" onClick={() => setAnchor(new Date(anchor.getTime() + span * DAY))}><IconChevronRight size={18} /></IconButton>
        <Typography variant="subtitle2" fontWeight={800} sx={{ px: 1 }}>{fmtDate(ymd(from))} – {fmtDate(ymd(to))}</Typography>
        <Box sx={{ flex: 1 }} />
        {loading && <CircularProgress size={18} />}
        <Tabs value={span} onChange={(_, v) => setSpan(v)} sx={{ minHeight: 34, '& .MuiTab-root': { minHeight: 34, py: 0, textTransform: 'none', fontWeight: 700 } }}>
          <Tab value={7} label="7 days" /><Tab value={14} label="14 days" />
        </Tabs>
      </Stack>
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'auto' }}>
        <Box sx={{ minWidth: 760 }}>
          <Box sx={{ display: 'flex', borderBottom: '1px solid', borderColor: 'divider', position: 'sticky', top: 0, bgcolor: 'background.paper', zIndex: 2 }}>
            <Box sx={{ width: labelW, flexShrink: 0, p: 1.25, fontSize: 12, fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>Vehicle</Box>
            <Box sx={{ flex: 1, display: 'flex' }}>
              {days.map((d) => {
                const isToday = d.getTime() === today;
                return (
                  <Box key={d.getTime()} sx={{ flex: 1, textAlign: 'center', py: 0.9, borderLeft: '1px solid', borderColor: 'divider', bgcolor: isToday ? alpha(theme.palette.primary.main, 0.08) : [5, 6].includes(d.getDay()) ? alpha(theme.palette.text.primary, 0.03) : 'transparent' }}>
                    <Typography sx={{ fontSize: 11, color: 'text.secondary', fontWeight: 700 }}>{d.toLocaleDateString(undefined, { weekday: 'short' })}</Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 800, color: isToday ? 'primary.main' : 'text.primary' }}>{d.getDate()}</Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
          {!data.vehicles.length && !loading && <Box sx={{ p: 5, textAlign: 'center' }}><Typography fontWeight={700}>No vehicles yet</Typography></Box>}
          {data.vehicles.map((v) => {
            const trips = data.trips.filter((t) => t.vehicle_id === v.id);
            const unavailable = ['out_of_service', 'in_service'].includes(v.status);
            return (
              <Box key={v.id} sx={{ display: 'flex', borderBottom: '1px solid', borderColor: 'divider', minHeight: 58, bgcolor: dragOver === v.id ? alpha(theme.palette.primary.main, 0.08) : 'transparent' }}
                onDragOver={(e) => { if (dragging.current) { e.preventDefault(); setDragOver(v.id); } }} onDragLeave={() => setDragOver((c) => (c === v.id ? null : c))} onDrop={(e) => { e.preventDefault(); drop(v.id); }}>
                <Box sx={{ width: labelW, flexShrink: 0, p: 1.1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 0.4 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center"><Typography variant="body2" fontWeight={800}>{v.code}</Typography><StatusChip status={v.status} /></Stack>
                  <Box><PlateBadge vehicle={v} size="sm" /></Box>
                </Box>
                <Box onClick={(e) => clickRow(e, v)} sx={{ flex: 1, position: 'relative', cursor: canCreate ? 'cell' : 'default', backgroundImage: `repeating-linear-gradient(90deg, transparent 0, transparent calc(${100 / span}% - 1px), ${theme.palette.divider} calc(${100 / span}% - 1px), ${theme.palette.divider} ${100 / span}%)` }}>
                  {unavailable && <Box sx={{ position: 'absolute', inset: 0, bgcolor: alpha(theme.palette.warning.main, 0.07), pointerEvents: 'none' }} />}
                  {nowPct != null && <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: `${nowPct}%`, width: 2, bgcolor: 'error.main', opacity: 0.6, pointerEvents: 'none', zIndex: 1 }} />}
                  {trips.map((t) => {
                    const l = pct(t.startMs);
                    const w = Math.max(1.2, pct(t.endMs) - l);
                    const draggable = canEdit && t.status === 'planned';
                    return (
                      <Tooltip key={t.id} title={`${t.title || PURPOSES[t.purpose]} · ${fmtDateTime(t.startMs)} – ${fmtDateTime(t.endMs)}${t.driver ? ` · ${personName(t.driver)}` : ''}`} arrow>
                        <Box
                          draggable={draggable} onDragStart={() => { dragging.current = t; }} onDragEnd={() => { dragging.current = null; setDragOver(null); }}
                          onClick={(e) => { e.stopPropagation(); setDetail(t); }}
                          sx={{ position: 'absolute', top: 9, bottom: 9, left: `${l}%`, width: `${w}%`, minWidth: 96, borderRadius: 1.5, bgcolor: barColor(t), color: '#fff', px: 0.75, display: 'flex', alignItems: 'center', overflow: 'hidden', cursor: draggable ? 'grab' : 'pointer', opacity: t.status === 'completed' ? 0.8 : 1, boxShadow: 1, zIndex: 0, border: t.status === 'planned' ? '1px dashed rgba(255,255,255,.7)' : 'none' }}
                        >
                          <Typography noWrap sx={{ fontSize: 11, fontWeight: 700 }}>{t.title || PURPOSES[t.purpose]}</Typography>
                        </Box>
                      </Tooltip>
                    );
                  })}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Paper>
      <Stack direction="row" spacing={2} sx={{ mt: 1.25 }} flexWrap="wrap" useFlexGap>
        {[['Pickup', theme.palette.primary.main], ['Outbound', theme.palette.warning.main], ['Transfer', theme.palette.info.main], ['On the road', theme.palette.info.dark], ['Completed', theme.palette.success.main]].map(([l, c]) => (
          <Stack key={l} direction="row" spacing={0.6} alignItems="center"><Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: c }} /><Typography variant="caption" color="text.secondary">{l}</Typography></Stack>
        ))}
        <Typography variant="caption" color="text.secondary">Click an empty slot to plan a trip{canEdit ? ', drag a planned trip onto another vehicle to move it' : ''}.</Typography>
      </Stack>

      <TripDialog open={Boolean(planning)} defaults={planning} onClose={() => setPlanning(null)} onSaved={() => { setPlanning(null); reload(); }} />
      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        {detail && (
          <>
            <DialogTitle sx={{ fontWeight: 800 }}>{detail.title || PURPOSES[detail.purpose]}</DialogTitle>
            <DialogContent>
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center"><PlateBadge vehicle={detail.vehicle} size="sm" /><StatusChip map={TRIP_STATUS} status={detail.status} /><Chip size="small" variant="outlined" color={PURPOSE_COLOR[detail.purpose]} label={PURPOSES[detail.purpose]} /></Stack>
                <Typography variant="body2"><b>When:</b> {fmtDateTime(detail.startMs)} – {fmtDateTime(detail.endMs)}</Typography>
                <Typography variant="body2"><b>Driver:</b> {personName(detail.driver) || '—'}</Typography>
                {(detail.from_location || detail.to_location) && <Typography variant="body2"><b>Route:</b> {detail.from_location || '…'} → {detail.to_location || '…'}</Typography>}
                {detail.distance_km != null && <Typography variant="body2"><b>Distance:</b> {fmtKm(detail.distance_km)}</Typography>}
                {detail.load_qty && <Typography variant="body2"><b>Load:</b> {detail.load_qty}</Typography>}
                {detail.notes && <Typography variant="body2" color="text.secondary">{detail.notes}</Typography>}
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2, justifyContent: 'space-between' }}>
              <Box><TripActions t={detail} canEdit={canEdit} act={{ open: (type, t) => { setDetail(null); act.open(type, t); } }} /></Box>
              <Button onClick={() => setDetail(null)}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      {act.node}
    </Box>
  );
};

/* ───────────────────────── Page ───────────────────────── */

const TripBoard = () => {
  const { hasPermission } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('missing') ? 'list' : (params.get('view') || 'board');
  const [planning, setPlanning] = useState(false);
  const [key, setKey] = useState(0);
  const bump = () => setKey((k) => k + 1);
  return (
    <PageContainer title="Trips & Dispatch">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Trips & Dispatch" subtitle="Plan which vehicle and driver goes where, and follow trips from start to finish."
          actions={hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setPlanning(true)} sx={{ borderRadius: 2, fontWeight: 700 }}>Plan a trip</Button>}
        />
        <Tabs value={tab} onChange={(_, v) => setParams(v === 'board' ? {} : { view: v })} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Tab value="board" label="Timeline" sx={{ textTransform: 'none', fontWeight: 700 }} />
          <Tab value="list" label="All trips" sx={{ textTransform: 'none', fontWeight: 700 }} />
        </Tabs>
        {tab === 'board' ? <TimelineBoard reloadKey={key} onChanged={bump} /> : <TripList reloadKey={key} onChanged={bump} />}
      </Box>
      <TripDialog open={planning} onClose={() => setPlanning(false)} onSaved={() => { setPlanning(false); bump(); }} />
    </PageContainer>
  );
};

export default TripBoard;
