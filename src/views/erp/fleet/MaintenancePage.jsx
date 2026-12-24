import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, LinearProgress, Link, MenuItem, Paper,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconCheck, IconPaperclip, IconPencil, IconPlayerPlay, IconPlus, IconSend, IconTool, IconTrash, IconX } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { VehicleSelect, useVehicleOptions } from './FuelPage';
import {
  ACCOUNTS_STATUS, FilePick, Kpi, PageHeader, PlateBadge, ReasonDialog, SERVICE_STATUS, Section, StatusChip, errText, fmtDate, fmtKm, fmtMoney, fmtNum, todayStr, toFormData, useFleetMeta,
} from './fleetShared';

const PLAN_STATUS = { overdue: ['Overdue', 'error'], soon: ['Due soon', 'warning'], ok: ['On track', 'success'], unscheduled: ['Not scheduled', 'default'] };
const PLAN_NAMES = ['Oil and filter change', 'Tyres', 'Brake service', 'Annual inspection', 'Battery', 'Air filter', 'Transmission service', 'Coolant'];

/* ───────────────────────── Plan dialog ───────────────────────── */

export const PlanDialog = ({ open, onClose, onSaved, vehicle, plan }) => {
  const editing = Boolean(plan?.id);
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!open) return;
    setError('');
    setF(editing ? { name: plan.name, everyKm: plan.every_km ?? '', everyMonths: plan.every_months ?? '', lastDoneKm: plan.last_done_km ?? '', lastDoneDate: plan.last_done_date || '' }
      : { name: '', everyKm: '', everyMonths: '', lastDoneKm: vehicle?.odometer ?? '', lastDoneDate: todayStr() });
  }, [open, plan, editing, vehicle]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      const res = editing ? await apiService.put(`/fleet/vehicles/${vehicle.id}/plans/${plan.id}`, f) : await apiService.post(`/fleet/vehicles/${vehicle.id}/plans`, f);
      onSaved(res.data);
    } catch (e) { setError(errText(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{editing ? 'Edit service plan' : 'Add a service plan'}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        <Stack spacing={1.5} sx={{ mt: 0.5 }}>
          <Autocomplete freeSolo options={PLAN_NAMES} value={f.name || ''} onInputChange={(_, v) => setF((p) => ({ ...p, name: v }))} renderInput={(p) => <TextField {...p} size="small" label="Service" required autoFocus />} />
          <Stack direction="row" spacing={1.5}>
            <TextField size="small" fullWidth label="Every (km)" value={f.everyKm ?? ''} onChange={set('everyKm')} placeholder="10000" />
            <TextField size="small" fullWidth label="Every (months)" value={f.everyMonths ?? ''} onChange={set('everyMonths')} placeholder="6" />
          </Stack>
          <Typography variant="caption" color="text.secondary">Whichever comes first makes it due. Leave one blank if it only repeats by distance or only by time.</Typography>
          <Stack direction="row" spacing={1.5}>
            <TextField size="small" fullWidth label="Last done at (km)" value={f.lastDoneKm ?? ''} onChange={set('lastDoneKm')} />
            <TextField size="small" fullWidth type="date" label="Last done on" value={f.lastDoneDate || ''} onChange={set('lastDoneDate')} InputLabelProps={{ shrink: true }} />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || !String(f.name || '').trim()} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save' : 'Add plan'}</Button>
      </DialogActions>
    </Dialog>
  );
};

/* ───────────────────────── Service dialog ───────────────────────── */

/** mode: 'create' (new record), 'edit' (change one), 'complete' (finish a scheduled or running one). */
export const ServiceDialog = ({ open, mode = 'create', record, vehicleId: fixedVehicleId, planId, onClose, onSaved }) => {
  const meta = useFleetMeta();
  const vehicles = useVehicleOptions();
  const [f, setF] = useState({});
  const [file, setFile] = useState(null);
  const [plans, setPlans] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const types = (meta?.lookups?.service_type || []).map((x) => x.name);

  useEffect(() => {
    if (!open) return;
    setError(''); setFile(null);
    setF(record ? {
      vehicleId: record.vehicle_id, serviceType: record.service_type, planId: record.plan_id || '', workshop: record.workshop || '', serviceDate: record.service_date, odometer: record.odometer ?? '',
      description: record.description || '', partsCost: Number(record.parts_cost) || '', labourCost: Number(record.labour_cost) || '', vatAmount: Number(record.vat_amount) || '', status: record.status,
    } : { vehicleId: fixedVehicleId || '', serviceType: 'Scheduled service', planId: planId || '', workshop: '', serviceDate: todayStr(), odometer: '', description: '', partsCost: '', labourCost: '', vatAmount: '', status: 'scheduled' });
  }, [open, record, fixedVehicleId, planId]);

  useEffect(() => {
    if (!open || !f.vehicleId) { setPlans([]); return; }
    apiService.get(`/fleet/vehicles/${f.vehicleId}/plans`).then((r) => setPlans(r.data || [])).catch(() => setPlans([]));
  }, [open, f.vehicleId]);
  useEffect(() => {
    if (!open || mode === 'edit' || !f.vehicleId || f.odometer !== '') return;
    const v = vehicles.find((x) => x.id === Number(f.vehicleId));
    if (v && (f.status === 'completed' || mode === 'complete')) setF((p) => ({ ...p, odometer: Number(v.odometer) }));
  }, [open, mode, f.vehicleId, f.status, f.odometer, vehicles]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const total = (parseFloat(f.partsCost) || 0) + (parseFloat(f.labourCost) || 0) + (parseFloat(f.vatAmount) || 0);
  const completing = mode === 'complete' || (mode === 'create' && f.status === 'completed');

  const save = async () => {
    setBusy(true); setError('');
    try {
      const values = { ...f };
      if (mode === 'create') values.status = f.status;
      else delete values.status;
      delete values.vehicleId;
      if (mode === 'create') values.vehicleId = f.vehicleId;
      const fd = toFormData(values, 'invoice', file);
      let res;
      if (mode === 'create') res = await apiService.post('/fleet/maintenance', fd);
      else if (mode === 'complete') res = await apiService.post(`/fleet/maintenance/${record.id}/complete`, fd);
      else res = await apiService.put(`/fleet/maintenance/${record.id}`, fd);
      onSaved(res.data);
    } catch (e) { setError(errText(e, 'Could not save the service')); } finally { setBusy(false); }
  };

  const title = mode === 'complete' ? 'Complete the service' : mode === 'edit' ? 'Edit service' : 'Schedule or record a service';
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}><IconTool size={22} /> {title}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Grid container spacing={1.5}>
          <Grid size={12}><VehicleSelect required options={vehicles} value={f.vehicleId} onChange={(v) => setF((p) => ({ ...p, vehicleId: v, planId: '' }))} disabled={Boolean(fixedVehicleId) || mode !== 'create'} /></Grid>
          {mode === 'create' && (
            <Grid size={12}>
              <ToggleButtonGroup size="small" exclusive fullWidth value={f.status} onChange={(_, v) => v && setF((p) => ({ ...p, status: v }))}>
                <ToggleButton value="scheduled" sx={{ textTransform: 'none', fontWeight: 700 }}>Schedule for later</ToggleButton>
                <ToggleButton value="in_progress" sx={{ textTransform: 'none', fontWeight: 700 }}>In the workshop now</ToggleButton>
                <ToggleButton value="completed" sx={{ textTransform: 'none', fontWeight: 700 }}>Already done</ToggleButton>
              </ToggleButtonGroup>
            </Grid>
          )}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select size="small" fullWidth required label="Type" value={f.serviceType || ''} onChange={set('serviceType')}>
              {types.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              {f.serviceType && !types.includes(f.serviceType) && <MenuItem value={f.serviceType}>{f.serviceType}</MenuItem>}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select size="small" fullWidth label="Counts towards plan" value={f.planId || ''} onChange={set('planId')} helperText="Completing it resets that plan">
              <MenuItem value="">None</MenuItem>
              {plans.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth required type="date" label="Date" value={f.serviceDate || ''} onChange={set('serviceDate')} InputLabelProps={{ shrink: true }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth required={completing} label="Odometer (km)" value={f.odometer ?? ''} onChange={set('odometer')} helperText={completing ? 'Reading at the time of the service' : undefined} /></Grid>
          <Grid size={12}><TextField size="small" fullWidth label="Workshop" value={f.workshop || ''} onChange={set('workshop')} placeholder="Garage or supplier" /></Grid>
          <Grid size={12}><TextField size="small" fullWidth multiline minRows={2} label="What is being done" value={f.description || ''} onChange={set('description')} /></Grid>
          {(completing || mode === 'edit') && (
            <>
              <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth label="Parts" value={f.partsCost ?? ''} onChange={set('partsCost')} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth label="Labour" value={f.labourCost ?? ''} onChange={set('labourCost')} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth label="VAT" value={f.vatAmount ?? ''} onChange={set('vatAmount')} /></Grid>
              <Grid size={12}><Typography variant="body2" fontWeight={800}>Total {fmtMoney(total)}</Typography></Grid>
              <Grid size={12}><FilePick label="Attach the workshop invoice" file={file} onChange={setFile} existingName={record?.invoice_name} /></Grid>
            </>
          )}
        </Grid>
        {completing && <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>The cost goes to Accounts for approval and the vehicle is available again.</Typography>}
        {mode === 'create' && f.status === 'in_progress' && <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>The vehicle shows as In service and cannot be booked until the service is completed.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || !f.vehicleId || !f.serviceType || !f.serviceDate || (completing && f.odometer === '')} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ borderRadius: 2, fontWeight: 700 }}>
          {mode === 'complete' ? 'Complete service' : mode === 'edit' ? 'Save changes' : f.status === 'completed' ? 'Save service' : f.status === 'in_progress' ? 'Send to workshop' : 'Schedule'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

/* ───────────────────────── Plan cards ───────────────────────── */

const PlanCard = ({ plan, onEdit, onDelete, onRecord, canEdit, canDelete }) => {
  const theme = useTheme();
  const [label, color] = PLAN_STATUS[plan.status] || PLAN_STATUS.unscheduled;
  const tone = theme.palette[color === 'default' ? 'grey' : color]?.main || theme.palette.grey[500];
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderLeft: `4px solid ${tone}` }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
        <Box>
          <Typography variant="subtitle2" fontWeight={800}>{plan.name}</Typography>
          <Typography variant="caption" color="text.secondary">Every {[plan.every_km && `${fmtNum(plan.every_km)} km`, plan.every_months && `${plan.every_months} months`].filter(Boolean).join(' or ')}</Typography>
        </Box>
        <Chip size="small" color={color} variant={plan.status === 'ok' ? 'outlined' : 'filled'} label={label} sx={{ fontWeight: 700 }} />
      </Stack>
      {plan.progress != null && (
        <Box sx={{ mt: 1.5 }}>
          <LinearProgress variant="determinate" value={Math.min(100, plan.progress)} color={color === 'default' ? 'inherit' : color} sx={{ height: 8, borderRadius: 4, bgcolor: alpha(tone, 0.15) }} />
          <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
            <Typography variant="caption" color="text.secondary">Done {fmtDate(plan.last_done_date)}{plan.last_done_km != null ? ` · ${fmtNum(plan.last_done_km)} km` : ''}</Typography>
            <Typography variant="caption" fontWeight={700}>{plan.progress}%</Typography>
          </Stack>
        </Box>
      )}
      <Typography variant="body2" sx={{ mt: 1 }}>
        {plan.kmRemaining != null && (plan.kmRemaining <= 0 ? <b style={{ color: theme.palette.error.main }}>{fmtNum(Math.abs(plan.kmRemaining))} km over. </b> : <>In <b>{fmtNum(plan.kmRemaining)} km</b>. </>)}
        {plan.estimatedDate && <>Expected around <b>{fmtDate(plan.estimatedDate)}</b>.</>}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 1.25 }}>
        {canEdit && <Button size="small" variant="outlined" startIcon={<IconCheck size={15} />} onClick={onRecord} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Record service</Button>}
        {canEdit && <IconButton size="small" onClick={onEdit}><IconPencil size={16} /></IconButton>}
        {canDelete && <IconButton size="small" color="error" onClick={onDelete}><IconTrash size={16} /></IconButton>}
      </Stack>
    </Paper>
  );
};

/* ───────────────────────── Records table ───────────────────────── */

const RecordsTable = ({ vehicleId, reloadKey, onChanged, setError }) => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const meta = useFleetMeta();
  const showMoney = meta?.showMoney !== false;
  const vehicles = useVehicleOptions();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [vId, setVId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [dlg, setDlg] = useState(null);
  const canEdit = hasPermission('fleet.update');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiService.get('/fleet/maintenance', { page: page + 1, pageSize, vehicleId: vehicleId || vId, status });
      setRows(res.data || []); setTotal(res.pagination?.totalItems || 0); setSummary(res.summary || null);
    } catch (e) { setError(errText(e, 'Could not load services')); } finally { setLoading(false); }
  }, [page, pageSize, vehicleId, vId, status, setError]);
  useEffect(() => { load(); }, [load, reloadKey]);
  const changed = () => { setDlg(null); load(); onChanged?.(); };
  const run = async (fn) => { try { await fn(); changed(); } catch (e) { setError(errText(e)); } };

  const chips = [
    !vehicleId && vId && { key: 'v', label: 'Vehicle', value: vehicles.find((v) => v.id === Number(vId))?.code || vId, onDelete: () => setVId('') },
    status && { key: 's', label: 'Status', value: SERVICE_STATUS[status].label, onDelete: () => setStatus('') },
  ].filter(Boolean);
  const head = [!vehicleId && 'Vehicle', 'Date', 'Service', 'Workshop', 'Odometer', showMoney && 'Cost', 'Downtime', 'Status', 'Accounts', ''].filter(Boolean);

  return (
    <Box>
      {summary && (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: `repeat(${showMoney ? 3 : 2}, 1fr)` }, mb: 2 }}>
          <Kpi label="Services" value={fmtNum(total)} color="info" />
          {showMoney && <Kpi label="Total cost" value={fmtMoney(summary.spend, 0)} color="warning" />}
          <Kpi label="Time in the workshop" value={fmtNum(summary.downtimeHours)} unit="hours" />
        </Box>
      )}
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <FilterPanel chips={chips} onClearAll={() => { setVId(''); setStatus(''); setPage(0); }}>
          <FilterGroup label="Services">
            {!vehicleId && <FilterSelect label="Vehicle" width="100%" value={vId} onChange={(v) => { setVId(v); setPage(0); }} options={vehicles.map((v) => ({ value: v.id, label: `${v.code} · ${v.plate_number}` }))} />}
            <FilterSelect label="Status" width="100%" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={Object.entries(SERVICE_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          </FilterGroup>
        </FilterPanel>
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow>{head.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><CircularProgress size={26} /></TableCell></TableRow>}
              {!loading && !rows.length && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>No services yet</Typography></TableCell></TableRow>}
              {!loading && rows.map((r) => {
                const hours = r.downtime_start && r.downtime_end ? Math.round((new Date(r.downtime_end) - new Date(r.downtime_start)) / 3600000) : null;
                return (
                  <TableRow key={r.id} hover>
                    {!vehicleId && <TableCell><Link component="button" underline="hover" onClick={() => navigate(`/erp/fleet/vehicles/${r.vehicle_id}?tab=maintenance`)}><Typography variant="body2" fontWeight={800}>{r.vehicle?.code}</Typography></Link><Typography variant="caption" color="text.secondary" display="block">{r.vehicle?.plate_number}</Typography></TableCell>}
                    <TableCell>{fmtDate(r.service_date)}</TableCell>
                    <TableCell><Typography variant="body2" fontWeight={700}>{r.service_type}</Typography>{r.plan && <Typography variant="caption" color="text.secondary">{r.plan.name}</Typography>}{r.description && <Typography variant="caption" color="text.secondary" display="block" noWrap sx={{ maxWidth: 220 }}>{r.description}</Typography>}</TableCell>
                    <TableCell>{r.workshop || r.supplier?.company_name || '—'}</TableCell>
                    <TableCell>{r.odometer != null ? fmtKm(r.odometer) : '—'}</TableCell>
                    {showMoney && <TableCell>{Number(r.total_amount) > 0 ? fmtMoney(r.total_amount) : '—'}</TableCell>}
                    <TableCell>{r.status === 'in_progress' ? 'In the workshop' : hours != null ? `${hours} h` : '—'}</TableCell>
                    <TableCell><StatusChip map={SERVICE_STATUS} status={r.status} /></TableCell>
                    <TableCell>
                      {['none', 'draft'].includes(r.accounts_status) ? '—' : <StatusChip map={ACCOUNTS_STATUS} status={r.accounts_status} />}
                      {r.accounts_status === 'rejected' && <Typography variant="caption" color="error.main" display="block" noWrap sx={{ maxWidth: 140 }} title={r.rejection_reason}>{r.rejection_reason}</Typography>}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {r.invoice_url && <Tooltip title="Invoice"><IconButton size="small" component="a" href={r.invoice_url} target="_blank" rel="noreferrer"><IconPaperclip size={16} /></IconButton></Tooltip>}
                      {canEdit && r.status === 'scheduled' && <Tooltip title="Send to the workshop"><IconButton size="small" onClick={() => run(() => apiService.post(`/fleet/maintenance/${r.id}/start`, {}))}><IconPlayerPlay size={16} /></IconButton></Tooltip>}
                      {canEdit && ['scheduled', 'in_progress'].includes(r.status) && <Tooltip title="Complete"><IconButton size="small" color="success" onClick={() => setDlg({ mode: 'complete', record: r })}><IconCheck size={16} /></IconButton></Tooltip>}
                      {canEdit && r.accounts_status === 'rejected' && <Tooltip title="Send to Accounts again"><IconButton size="small" onClick={() => run(() => apiService.post(`/fleet/costs/service/${r.id}/resubmit`, {}))}><IconSend size={16} /></IconButton></Tooltip>}
                      {canEdit && r.accounts_status !== 'approved' && r.status !== 'cancelled' && <Tooltip title="Edit"><IconButton size="small" onClick={() => setDlg({ mode: 'edit', record: r })}><IconPencil size={16} /></IconButton></Tooltip>}
                      {canEdit && ['scheduled', 'in_progress'].includes(r.status) && <Tooltip title="Cancel"><IconButton size="small" color="error" onClick={() => setDlg({ mode: 'cancel', record: r })}><IconX size={16} /></IconButton></Tooltip>}
                      {hasPermission('fleet.delete') && r.status !== 'in_progress' && r.accounts_status !== 'approved' && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => window.confirm('Delete this service record?') && run(() => apiService.delete(`/fleet/maintenance/${r.id}`))}><IconTrash size={16} /></IconButton></Tooltip>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
      </Paper>
      <ServiceDialog open={dlg?.mode === 'complete' || dlg?.mode === 'edit'} mode={dlg?.mode} record={dlg?.record} onClose={() => setDlg(null)} onSaved={changed} />
      <ReasonDialog open={dlg?.mode === 'cancel'} title="Cancel this service" text={dlg?.record?.service_type} confirmLabel="Cancel service" required={false} onClose={() => setDlg(null)} onConfirm={async (reason) => run(() => apiService.post(`/fleet/maintenance/${dlg.record.id}/cancel`, { reason }))} />
    </Box>
  );
};

/* ───────────────────────── Panel used on a vehicle ───────────────────────── */

export const MaintenancePanel = ({ vehicle, plans = [], reloadKey = 0, onChanged }) => {
  const { hasPermission } = useAuth();
  const [error, setError] = useState('');
  const [planDlg, setPlanDlg] = useState(null);
  const [svcDlg, setSvcDlg] = useState(null);
  const canEdit = hasPermission('fleet.update');
  const [key, setKey] = useState(0);
  const changed = () => { setKey((k) => k + 1); onChanged?.(); };
  const removePlan = async (p) => { if (!window.confirm(`Remove the plan "${p.name}"? Past services stay on record.`)) return; try { await apiService.delete(`/fleet/vehicles/${vehicle.id}/plans/${p.id}`); changed(); } catch (e) { setError(errText(e)); } };
  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Section title="Service plans" subtitle="What is due, by distance or by time, whichever comes first" action={hasPermission('fleet.create') && <Button size="small" variant="outlined" startIcon={<IconPlus size={16} />} onClick={() => setPlanDlg({})} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Add plan</Button>} sx={{ mb: 2.5 }}>
        {!plans.length ? <Typography variant="body2" color="text.secondary">No service plans yet. Add one (for example an oil change every 10,000 km or 6 months) and you are reminded before it is due.</Typography> : (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' } }}>
            {plans.map((p) => <PlanCard key={p.id} plan={p} canEdit={canEdit} canDelete={hasPermission('fleet.delete')} onEdit={() => setPlanDlg(p)} onDelete={() => removePlan(p)} onRecord={() => setSvcDlg({ planId: p.id, serviceType: p.name })} />)}
          </Box>
        )}
      </Section>
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
        <Typography variant="subtitle1" fontWeight={800}>Service history</Typography>
        {hasPermission('fleet.create') && <Button size="small" variant="contained" startIcon={<IconPlus size={16} />} onClick={() => setSvcDlg({})} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Schedule or record a service</Button>}
      </Stack>
      <RecordsTable vehicleId={vehicle.id} reloadKey={reloadKey + key} onChanged={onChanged} setError={setError} />
      <PlanDialog open={Boolean(planDlg)} vehicle={vehicle} plan={planDlg?.id ? planDlg : null} onClose={() => setPlanDlg(null)} onSaved={() => { setPlanDlg(null); changed(); }} />
      <ServiceDialog open={Boolean(svcDlg)} mode="create" vehicleId={vehicle.id} planId={svcDlg?.planId} onClose={() => setSvcDlg(null)} onSaved={() => { setSvcDlg(null); changed(); }} />
    </Box>
  );
};

/* ───────────────────────── Fleet-wide page ───────────────────────── */

const MaintenancePage = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const [upcoming, setUpcoming] = useState({ due: [], booked: [] });
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(null);
  const [key, setKey] = useState(0);
  const load = useCallback(() => { apiService.get('/fleet/maintenance/upcoming').then((r) => setUpcoming(r.data || { due: [], booked: [] })).catch((e) => setError(errText(e))); }, []);
  useEffect(() => { load(); }, [load, key]);
  const changed = () => { setKey((k) => k + 1); };
  const due = upcoming.due;
  const planLine = (p) => `${p.kmRemaining != null ? (p.kmRemaining <= 0 ? `${fmtNum(Math.abs(p.kmRemaining))} km over` : `in ${fmtNum(p.kmRemaining)} km`) : ''}${p.estimatedDate ? `${p.kmRemaining != null ? ' · ' : ''}about ${fmtDate(p.estimatedDate)}` : ''}`;
  return (
    <PageContainer title="Maintenance">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Maintenance" subtitle="Services that are due, vehicles in the workshop and every service on record."
          actions={hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setAdding({})} sx={{ borderRadius: 2, fontWeight: 700 }}>Schedule or record a service</Button>}
        />
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Section title="Due and overdue" subtitle={`${due.filter((d) => d.status === 'overdue').length} overdue · ${due.filter((d) => d.status === 'soon').length} due soon`} pad={0}>
              {!due.length ? <Typography variant="body2" color="text.secondary" sx={{ p: 2.5 }}>Nothing is due. Service plans on each vehicle appear here as they come up.</Typography> : due.map((p) => (
                <Stack key={p.id} direction="row" alignItems="center" spacing={1.5} onClick={() => navigate(`/erp/fleet/vehicles/${p.vehicle.id}?tab=maintenance`)} sx={{ px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: p.status === 'overdue' ? theme.palette.error.main : theme.palette.warning.main, flexShrink: 0 }} />
                  <PlateBadge vehicle={p.vehicle} size="sm" />
                  <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={800} noWrap>{p.name}</Typography><Typography variant="caption" color="text.secondary">{p.vehicle.code} · {planLine(p)}</Typography></Box>
                  <Chip size="small" color={p.status === 'overdue' ? 'error' : 'warning'} label={p.status === 'overdue' ? 'Overdue' : 'Due soon'} sx={{ fontWeight: 700 }} />
                </Stack>
              ))}
            </Section>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Section title="Booked and in the workshop" subtitle={`${upcoming.booked.length} open`} pad={0}>
              {!upcoming.booked.length ? <Typography variant="body2" color="text.secondary" sx={{ p: 2.5 }}>No workshop visits are booked.</Typography> : upcoming.booked.map((b) => (
                <Stack key={b.id} direction="row" alignItems="center" spacing={1.5} onClick={() => navigate(`/erp/fleet/vehicles/${b.vehicle_id}?tab=maintenance`)} sx={{ px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                  <PlateBadge vehicle={b.vehicle} size="sm" />
                  <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={800} noWrap>{b.service_type}</Typography><Typography variant="caption" color="text.secondary">{b.vehicle.code} · {fmtDate(b.service_date)}{b.workshop ? ` · ${b.workshop}` : ''}</Typography></Box>
                  <StatusChip map={SERVICE_STATUS} status={b.status} />
                </Stack>
              ))}
            </Section>
          </Grid>
        </Grid>
        <Typography variant="subtitle1" fontWeight={800} mb={1.5}>Service history</Typography>
        <RecordsTable reloadKey={key} onChanged={changed} setError={setError} />
      </Box>
      <ServiceDialog open={Boolean(adding)} mode="create" onClose={() => setAdding(null)} onSaved={() => { setAdding(null); changed(); }} />
    </PageContainer>
  );
};

export default MaintenancePage;
