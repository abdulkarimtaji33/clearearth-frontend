import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, IconButton, Link,
  MenuItem, Paper, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { IconAlertTriangle, IconDroplet, IconPaperclip, IconPencil, IconPlus, IconSend, IconTrash } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import {
  ACCOUNTS_STATUS, FilePick, Kpi, PageHeader, PlateBadge, StatusChip, errText, fmtDate, fmtKm, fmtMoney, fmtNum, personName, sevColor, todayStr, toFormData, useFleetMeta,
} from './fleetShared';

const PAYMENT_METHODS = ['Fuel card', 'Company card', 'Cash', 'Bank transfer', 'Other'];

/** Pick one vehicle from the fleet (hidden when the vehicle is fixed by the page). */
export const useVehicleOptions = () => {
  const [list, setList] = useState([]);
  useEffect(() => { apiService.get('/fleet/vehicles/options').then((r) => setList(r.data || [])).catch(() => {}); }, []);
  return list;
};

export const VehicleSelect = ({ value, onChange, options, label = 'Vehicle', required, disabled, size = 'small', sx }) => (
  <Autocomplete
    options={options} disabled={disabled} size={size} sx={sx}
    value={options.find((v) => v.id === Number(value)) || null}
    getOptionLabel={(v) => `${v.code} · ${[v.plate_code, v.plate_number].filter(Boolean).join(' ')}${v.make ? ` · ${v.make} ${v.model || ''}` : ''}`}
    isOptionEqualToValue={(a, b) => a.id === b.id}
    onChange={(_, v) => onChange(v ? v.id : '')}
    renderOption={(props, v) => (
      <Box component="li" {...props} key={v.id} sx={{ display: 'flex', gap: 1.25, alignItems: 'center' }}>
        <PlateBadge vehicle={v} size="sm" />
        <Box><Typography variant="body2" fontWeight={700}>{v.code} {v.make ? `· ${v.make} ${v.model || ''}` : ''}</Typography><Typography variant="caption" color="text.secondary">{v.vehicle_type || ''}</Typography></Box>
      </Box>
    )}
    renderInput={(p) => <TextField {...p} label={label} required={required} />}
  />
);

/** Quick-add form for a fuel fill; also edits an existing one. */
export const FuelDialog = ({ open, onClose, onSaved, vehicleId: fixedVehicleId, record }) => {
  const meta = useFleetMeta();
  const vehicles = useVehicleOptions();
  const editing = Boolean(record?.id);
  const blank = useMemo(() => ({ vehicleId: fixedVehicleId || '', fuelDate: todayStr(), odometer: '', litres: '', pricePerLitre: '', totalAmount: '', vatIncluded: false, fullTank: true, station: '', paymentMethod: 'Fuel card', driverId: '', notes: '' }), [fixedVehicleId]);
  const [f, setF] = useState(blank);
  const [file, setFile] = useState(null);
  const [hint, setHint] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [odoWarn, setOdoWarn] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(''); setOdoWarn(false); setFile(null);
    setF(editing ? {
      vehicleId: record.vehicle_id, fuelDate: record.fuel_date, odometer: record.odometer ?? '', litres: record.litres ?? '', pricePerLitre: record.price_per_litre ?? '',
      totalAmount: record.total_amount ?? '', vatIncluded: Number(record.vat_amount) > 0, fullTank: Boolean(record.full_tank), station: record.station || '', paymentMethod: record.payment_method || 'Fuel card', driverId: record.driver_id || '', notes: record.notes || '',
    } : blank);
    apiService.get('/fleet/drivers').then((r) => setDrivers(r.data || [])).catch(() => {});
  }, [open, record, editing, blank]);

  useEffect(() => {
    if (!open || !f.vehicleId) { setHint(null); return; }
    apiService.get(`/fleet/fuel/hint/${f.vehicleId}`).then((r) => {
      setHint(r.data);
      if (!editing) setF((p) => ({ ...p, driverId: p.driverId || r.data.defaultDriverId || '', pricePerLitre: p.pricePerLitre || (r.data.lastFill?.pricePerLitre ?? '') }));
    }).catch(() => setHint(null));
  }, [open, f.vehicleId, editing]);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const litres = parseFloat(f.litres) || 0;
  const price = parseFloat(f.pricePerLitre) || 0;
  const odo = f.odometer === '' ? null : parseFloat(f.odometer);
  const total = parseFloat(f.totalAmount) || 0;
  const vat = f.vatIncluded ? Math.round((total * 5 / 105) * 100) / 100 : 0;

  // Total follows litres x price until the amount is typed by hand.
  const [totalTouched, setTotalTouched] = useState(false);
  useEffect(() => { if (open) setTotalTouched(editing); }, [open, editing]);
  useEffect(() => {
    if (!totalTouched && litres > 0 && price > 0) setF((p) => ({ ...p, totalAmount: String(Math.round(litres * price * 100) / 100) }));
  }, [litres, price, totalTouched]);

  const warnings = [];
  if (hint && odo != null && hint.lastFill?.odometer != null && odo < hint.lastFill.odometer) warnings.push({ sev: 'error', text: `Lower than the last fill (${fmtNum(hint.lastFill.odometer)} km on ${fmtDate(hint.lastFill.date)}). Check the reading.` });
  if (hint?.tankLitres && litres > hint.tankLitres * 1.05) warnings.push({ sev: 'error', text: `${litres} L is more than the ${hint.tankLitres} L tank.` });
  const since = hint?.lastFill?.odometer != null && odo != null && odo >= hint.lastFill.odometer ? odo - hint.lastFill.odometer : null;
  if (since != null && since < 30 && litres >= 20) warnings.push({ sev: 'warning', text: `Only ${Math.round(since)} km since the last fill.` });
  if (since != null && since >= 30 && litres > 0 && hint?.lastFill) {
    const kmL = since / litres;
    warnings.push({ sev: hint.avgKmPerL && kmL < hint.avgKmPerL * 0.75 ? 'warning' : 'info', text: `About ${kmL.toFixed(1)} km per litre since the last fill${hint.avgKmPerL ? ` (usually ${hint.avgKmPerL.toFixed(1)})` : ''}. Exact once the tank is full again.` });
  }

  const save = async (confirmOdometer = false) => {
    setBusy(true); setError(''); setOdoWarn(false);
    try {
      const values = {
        vehicleId: f.vehicleId, fuelDate: f.fuelDate, odometer: f.odometer, litres: f.litres, pricePerLitre: f.pricePerLitre, totalAmount: f.totalAmount,
        vatAmount: vat || '', fullTank: f.fullTank, station: f.station, paymentMethod: f.paymentMethod, driverId: f.driverId, notes: f.notes, confirmOdometer: confirmOdometer ? 'true' : '',
      };
      const fd = toFormData(values, 'receipt', file);
      const res = editing ? await apiService.put(`/fleet/fuel/${record.id}`, fd) : await apiService.post('/fleet/fuel', fd);
      onSaved(res.data);
    } catch (e) {
      const msg = errText(e, 'Could not save the fuel fill');
      setError(msg);
      if (/odometer/i.test(msg)) setOdoWarn(true);
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}><IconDroplet size={22} /> {editing ? 'Edit fuel fill' : 'Log a fuel fill'}</DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} action={odoWarn ? <Button color="inherit" size="small" onClick={() => save(true)}>Save anyway</Button> : null}>{error}</Alert>
        )}
        <Grid container spacing={1.5}>
          <Grid size={12}><VehicleSelect required options={vehicles} value={f.vehicleId} onChange={(v) => setF((p) => ({ ...p, vehicleId: v }))} disabled={Boolean(fixedVehicleId) || editing} /></Grid>
          {hint && (
            <Grid size={12}>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip size="small" label={`Odometer ${fmtKm(hint.odometer)}`} />
                {hint.lastFill && <Chip size="small" variant="outlined" label={`Last fill ${fmtDate(hint.lastFill.date)} · ${hint.lastFill.litres} L${hint.lastFill.odometer != null ? ` · ${fmtNum(hint.lastFill.odometer)} km` : ''}`} />}
                {hint.tankLitres && <Chip size="small" variant="outlined" label={`Tank ${hint.tankLitres} L`} />}
                {hint.fuelType && <Chip size="small" variant="outlined" label={hint.fuelType} />}
              </Stack>
            </Grid>
          )}
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Date" type="date" size="small" fullWidth required value={f.fuelDate} onChange={set('fuelDate')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayStr() }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Odometer (km)" size="small" fullWidth value={f.odometer} onChange={set('odometer')} inputProps={{ inputMode: 'decimal' }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Litres" size="small" fullWidth required value={f.litres} onChange={set('litres')} inputProps={{ inputMode: 'decimal' }} autoFocus /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Price per litre" size="small" fullWidth value={f.pricePerLitre} onChange={(e) => { setTotalTouched(false); set('pricePerLitre')(e); }} inputProps={{ inputMode: 'decimal' }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField label="Total paid" size="small" fullWidth required value={f.totalAmount} onChange={(e) => { setTotalTouched(true); set('totalAmount')(e); }} inputProps={{ inputMode: 'decimal' }} /></Grid>
          {warnings.map((w, i) => <Grid size={12} key={i}><Alert severity={w.sev} icon={w.sev === 'info' ? undefined : <IconAlertTriangle size={18} />} sx={{ borderRadius: 2, py: 0 }}>{w.text}</Alert></Grid>)}
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormControlLabel control={<Switch checked={f.fullTank} onChange={(e) => setF((p) => ({ ...p, fullTank: e.target.checked }))} />} label={<Box><Typography variant="body2" fontWeight={700}>Filled to full</Typography><Typography variant="caption" color="text.secondary">Needed to measure km per litre</Typography></Box>} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <FormControlLabel control={<Checkbox checked={f.vatIncluded} onChange={(e) => setF((p) => ({ ...p, vatIncluded: e.target.checked }))} />} label={<Typography variant="body2">Total includes 5% VAT{vat ? ` (${fmtMoney(vat)})` : ''}</Typography>} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField label="Station" size="small" fullWidth value={f.station} onChange={set('station')} placeholder="ENOC, ADNOC…" /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select label="Paid by" size="small" fullWidth value={f.paymentMethod} onChange={set('paymentMethod')}>
              {PAYMENT_METHODS.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={12}>
            <Autocomplete size="small" options={drivers} value={drivers.find((d) => d.id === Number(f.driverId)) || null} getOptionLabel={(d) => personName(d)} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, d) => setF((p) => ({ ...p, driverId: d ? d.id : '' }))} renderInput={(p) => <TextField {...p} label="Driver" />} />
          </Grid>
          <Grid size={12}><TextField label="Notes" size="small" fullWidth value={f.notes} onChange={set('notes')} /></Grid>
          <Grid size={12}><FilePick label="Attach the receipt" file={file} onChange={setFile} existingName={editing ? record.receipt_name : ''} helper="A photo or PDF of the receipt helps Accounts approve it faster." /></Grid>
        </Grid>
        {!editing && <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>The cost is sent to Accounts for approval when you save.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={() => save(false)} disabled={busy || !f.vehicleId || !litres || !total} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save changes' : 'Save fill'}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** The list of fills with km per litre and warnings. Pass `vehicleId` to show one vehicle. */
export const FuelPanel = ({ vehicleId, reloadKey = 0, onChanged }) => {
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
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/fleet/fuel', { page: page + 1, pageSize, vehicleId: vehicleId || vId, from, to, status, flagged: flagged ? 'true' : '' });
      setRows(res.data || []); setTotal(res.pagination?.totalItems || 0); setSummary(res.summary || null);
    } catch (e) { setError(errText(e, 'Could not load fuel')); } finally { setLoading(false); }
  }, [page, pageSize, vehicleId, vId, from, to, status, flagged]);
  useEffect(() => { load(); }, [load, reloadKey]);

  const changed = () => { load(); onChanged?.(); };
  const remove = async (r) => {
    if (!window.confirm('Delete this fuel record?')) return;
    try { await apiService.delete(`/fleet/fuel/${r.id}`); changed(); } catch (e) { setError(errText(e)); }
  };
  const resubmit = async (r) => { try { await apiService.post(`/fleet/costs/fuel/${r.id}/resubmit`, {}); changed(); } catch (e) { setError(errText(e)); } };

  const chips = [
    !vehicleId && vId && { key: 'v', label: 'Vehicle', value: vehicles.find((v) => v.id === Number(vId))?.code || vId, onDelete: () => setVId('') },
    from && { key: 'from', label: 'From', value: from, onDelete: () => setFrom('') },
    to && { key: 'to', label: 'To', value: to, onDelete: () => setTo('') },
    status && { key: 's', label: 'Accounts', value: ACCOUNTS_STATUS[status]?.label, onDelete: () => setStatus('') },
    flagged && { key: 'f', label: 'Show', value: 'Warnings only', onDelete: () => setFlagged(false) },
  ].filter(Boolean);
  const canEdit = hasPermission('fleet.update');
  const head = [!vehicleId && 'Vehicle', 'Date', 'Odometer', 'Litres', 'Km / litre', showMoney && 'Cost', 'Station', 'Warnings', 'Accounts', ''].filter(Boolean);

  return (
    <Box>
      {summary && (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: `repeat(${showMoney ? 4 : 3}, 1fr)` }, mb: 2 }}>
          <Kpi label="Fills" value={fmtNum(summary.fills)} color="info" />
          <Kpi label="Litres" value={fmtNum(summary.litres, 0)} unit="L" />
          {showMoney && <Kpi label="Spend" value={fmtMoney(summary.spend, 0)} color="warning" />}
          <Kpi label="Average efficiency" value={summary.avgKmPerL != null ? summary.avgKmPerL.toFixed(1) : '—'} unit={summary.avgKmPerL != null ? 'km/L' : ''} color="success" hint="Between full-tank fills" />
        </Box>
      )}
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <FilterPanel chips={chips} onClearAll={() => { setVId(''); setFrom(''); setTo(''); setStatus(''); setFlagged(false); setPage(0); }}>
          <FilterGroup label="Fuel fills">
            {!vehicleId && <FilterSelect label="Vehicle" width="100%" value={vId} onChange={(v) => { setVId(v); setPage(0); }} options={vehicles.map((v) => ({ value: v.id, label: `${v.code} · ${v.plate_number}` }))} />}
            <TextField label="From" type="date" size="small" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
            <TextField label="To" type="date" size="small" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
            <FilterSelect label="Accounts" width="100%" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={['pending', 'approved', 'rejected'].map((s) => ({ value: s, label: ACCOUNTS_STATUS[s].label }))} />
            <FormControlLabel control={<Switch checked={flagged} onChange={(e) => { setFlagged(e.target.checked); setPage(0); }} />} label="Warnings only" />
          </FilterGroup>
        </FilterPanel>
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow>{head.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><CircularProgress size={26} /></TableCell></TableRow>}
              {!loading && !rows.length && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>No fuel records</Typography><Typography variant="body2" color="text.secondary">Log a fill to start tracking efficiency and cost.</Typography></TableCell></TableRow>}
              {!loading && rows.map((r) => (
                <TableRow key={r.id} hover sx={{ cursor: canEdit ? 'pointer' : 'default' }} onClick={() => canEdit && setEditing(r)}>
                  {!vehicleId && <TableCell onClick={(e) => e.stopPropagation()}><Link component="button" underline="hover" onClick={() => navigate(`/erp/fleet/vehicles/${r.vehicle_id}`)}><Typography variant="body2" fontWeight={800}>{r.vehicle?.code}</Typography></Link><Typography variant="caption" color="text.secondary" display="block">{r.vehicle?.plate_number}</Typography></TableCell>}
                  <TableCell>{fmtDate(r.fuel_date)}</TableCell>
                  <TableCell>{r.odometer != null ? fmtKm(r.odometer) : '—'}{r.distance != null && r.distance >= 0 && <Typography variant="caption" color="text.secondary" display="block">+{fmtNum(r.distance)} km</Typography>}</TableCell>
                  <TableCell>{fmtNum(r.litres, 1)} L{!r.full_tank && <Typography variant="caption" color="text.secondary" display="block">part fill</Typography>}</TableCell>
                  <TableCell>{r.kmPerL != null ? <Typography variant="body2" fontWeight={800}>{r.kmPerL.toFixed(1)}</Typography> : '—'}</TableCell>
                  {showMoney && <TableCell>{fmtMoney(r.total_amount)}</TableCell>}
                  <TableCell>{r.station || '—'}<Typography variant="caption" color="text.secondary" display="block">{personName(r.driver)}</Typography></TableCell>
                  <TableCell sx={{ maxWidth: 240 }}>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                      {r.flags.filter((x) => x.severity !== 'low').map((x) => <Tooltip key={x.code} title={x.label}><Chip size="small" color={sevColor[x.severity] || 'default'} icon={<IconAlertTriangle size={13} />} label={{ odometer_back: 'Odometer', over_tank: 'Over tank', close_fills: 'Close fills', high_consumption: 'High use' }[x.code] || x.code} sx={{ fontWeight: 700 }} /></Tooltip>)}
                      {r.flags.some((x) => x.severity === 'low') && <Tooltip title={r.flags.find((x) => x.severity === 'low').label}><Chip size="small" variant="outlined" label="No trip" /></Tooltip>}
                    </Stack>
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <StatusChip map={ACCOUNTS_STATUS} status={r.accounts_status} />
                    {r.accounts_status === 'rejected' && <Tooltip title={r.rejection_reason || ''}><Typography variant="caption" color="error.main" display="block" noWrap sx={{ maxWidth: 140 }}>{r.rejection_reason}</Typography></Tooltip>}
                  </TableCell>
                  <TableCell align="right" onClick={(e) => e.stopPropagation()} sx={{ whiteSpace: 'nowrap' }}>
                    {r.receipt_url && <Tooltip title="Receipt"><IconButton size="small" component="a" href={r.receipt_url} target="_blank" rel="noreferrer"><IconPaperclip size={16} /></IconButton></Tooltip>}
                    {canEdit && r.accounts_status === 'rejected' && <Tooltip title="Send to Accounts again"><IconButton size="small" onClick={() => resubmit(r)}><IconSend size={16} /></IconButton></Tooltip>}
                    {canEdit && r.accounts_status !== 'approved' && <Tooltip title="Edit"><IconButton size="small" onClick={() => setEditing(r)}><IconPencil size={16} /></IconButton></Tooltip>}
                    {hasPermission('fleet.delete') && r.accounts_status !== 'approved' && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => remove(r)}><IconTrash size={16} /></IconButton></Tooltip>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
      </Paper>
      <FuelDialog open={Boolean(editing && editing.accounts_status !== 'approved')} record={editing} vehicleId={vehicleId} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />
    </Box>
  );
};

const FuelPage = () => {
  const { hasPermission } = useAuth();
  const [adding, setAdding] = useState(false);
  const [key, setKey] = useState(0);
  return (
    <PageContainer title="Fuel">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Fuel" subtitle="Every fill with its cost, km per litre and warnings for anything that looks wrong."
          actions={hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setAdding(true)} sx={{ borderRadius: 2, fontWeight: 700 }}>Log fuel</Button>}
        />
        <FuelPanel reloadKey={key} />
      </Box>
      <FuelDialog open={adding} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setKey((k) => k + 1); }} />
    </PageContainer>
  );
};

export default FuelPage;
