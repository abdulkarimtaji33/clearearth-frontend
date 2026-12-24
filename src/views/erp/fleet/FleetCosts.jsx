import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, Link, MenuItem, Paper, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { IconCoin, IconPaperclip, IconPencil, IconPlus, IconSend, IconTrash } from '@tabler/icons-react';
import { useNavigate, useSearchParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';
import FilterSelect from '../../../components/erp/FilterSelect';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { VehicleSelect, useVehicleOptions } from './FuelPage';
import {
  ACCOUNTS_STATUS, FilePick, Kpi, PageHeader, StatusChip, errText, fmtDate, fmtMoney, fmtNum, todayStr, toFormData, useDebounced, useFleetMeta,
} from './fleetShared';

const KIND_LABEL = { fuel: 'Fuel', service: 'Service', other: 'Other' };
const KIND_COLOR = { fuel: 'info', service: 'warning', other: 'secondary' };

/** Add or edit a cost that is not fuel or a service: fines, Salik, parking, insurance, registration. */
export const CostDialog = ({ open, onClose, onSaved, vehicleId: fixedVehicleId, record }) => {
  const meta = useFleetMeta();
  const vehicles = useVehicleOptions();
  const editing = Boolean(record?.id);
  const [f, setF] = useState({});
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const categories = (meta?.lookups?.cost_category || []).map((x) => x.name);
  useEffect(() => {
    if (!open) return;
    setError(''); setFile(null);
    setF(editing ? { vehicleId: record.vehicle_id, category: record.category, costDate: record.cost_date, amount: Number(record.amount) || '', vatAmount: Number(record.vat_amount) || '', reference: record.reference || '', description: record.description || '' }
      : { vehicleId: fixedVehicleId || '', category: categories[0] || 'Traffic fine', costDate: todayStr(), amount: '', vatAmount: '', reference: '', description: '' });
  }, [open, record, editing, fixedVehicleId]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      const values = { ...f };
      if (editing) delete values.vehicleId;
      const fd = toFormData(values, 'file', file);
      const res = editing ? await apiService.put(`/fleet/other-costs/${record.id}`, fd) : await apiService.post('/fleet/other-costs', fd);
      onSaved(res.data);
    } catch (e) { setError(errText(e, 'Could not save the cost')); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}><IconCoin size={22} /> {editing ? 'Edit cost' : 'Add a vehicle cost'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
        <Grid container spacing={1.5}>
          <Grid size={12}><VehicleSelect required options={vehicles} value={f.vehicleId} onChange={(v) => setF((p) => ({ ...p, vehicleId: v }))} disabled={Boolean(fixedVehicleId) || editing} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select size="small" fullWidth required label="Type of cost" value={f.category || ''} onChange={set('category')}>
              {categories.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              {f.category && !categories.includes(f.category) && <MenuItem value={f.category}>{f.category}</MenuItem>}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth required type="date" label="Date" value={f.costDate || ''} onChange={set('costDate')} InputLabelProps={{ shrink: true }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth required label="Total amount" value={f.amount ?? ''} onChange={set('amount')} inputProps={{ inputMode: 'decimal' }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="Of which VAT" value={f.vatAmount ?? ''} onChange={set('vatAmount')} inputProps={{ inputMode: 'decimal' }} /></Grid>
          <Grid size={12}><TextField size="small" fullWidth label="Reference" value={f.reference || ''} onChange={set('reference')} placeholder="Fine number, policy number…" /></Grid>
          <Grid size={12}><TextField size="small" fullWidth multiline minRows={2} label="Details" value={f.description || ''} onChange={set('description')} /></Grid>
          <Grid size={12}><FilePick label="Attach the notice or receipt" file={file} onChange={setFile} existingName={record?.file_name} /></Grid>
        </Grid>
        {!editing && <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>The cost is sent to Accounts for approval when you save.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || !f.vehicleId || !f.category || !f.costDate || !parseFloat(f.amount)} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save changes' : 'Add cost'}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** Every cost of a vehicle (or the whole fleet) with where it stands with Accounts. */
export const CostsPanel = ({ vehicleId, reloadKey = 0, onChanged }) => {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const [params] = useSearchParams();
  const meta = useFleetMeta();
  const showMoney = meta?.showMoney !== false;
  const vehicles = useVehicleOptions();
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [vId, setVId] = useState('');
  const [status, setStatus] = useState(params.get('status') || '');
  const [kind, setKind] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const canEdit = hasPermission('fleet.update');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setError('');
      const res = await apiService.get('/fleet/costs', { page: page + 1, pageSize, vehicleId: vehicleId || vId, status, kind, from, to, search: q });
      setRows(res.data || []); setTotal(res.pagination?.totalItems || 0); setSummary(res.summary || null);
    } catch (e) { setError(errText(e, 'Could not load costs')); } finally { setLoading(false); }
  }, [page, pageSize, vehicleId, vId, status, kind, from, to, q]);
  useEffect(() => { load(); }, [load, reloadKey]);
  const changed = () => { load(); onChanged?.(); };

  const resubmit = async (r) => { try { await apiService.post(`/fleet/costs/${r.kind}/${r.id}/resubmit`, {}); changed(); } catch (e) { setError(errText(e)); } };
  const edit = async (r) => {
    if (r.kind === 'other') {
      try { const res = await apiService.get('/fleet/other-costs', { vehicleId: r.vehicle.id, pageSize: 100 }); setEditing((res.data || []).find((x) => x.id === r.id) || null); } catch (e) { setError(errText(e)); }
    } else navigate(`/erp/fleet/vehicles/${r.vehicle.id}?tab=${r.kind === 'fuel' ? 'fuel' : 'maintenance'}`);
  };
  const remove = async (r) => { if (!window.confirm('Delete this cost?')) return; try { await apiService.delete(`/fleet/other-costs/${r.id}`); changed(); } catch (e) { setError(errText(e)); } };

  const chips = [
    !vehicleId && vId && { key: 'v', label: 'Vehicle', value: vehicles.find((v) => v.id === Number(vId))?.code || vId, onDelete: () => setVId('') },
    status && { key: 's', label: 'Accounts', value: ACCOUNTS_STATUS[status]?.label, onDelete: () => setStatus('') },
    kind && { key: 'k', label: 'Type', value: KIND_LABEL[kind], onDelete: () => setKind('') },
    from && { key: 'f', label: 'From', value: from, onDelete: () => setFrom('') },
    to && { key: 't', label: 'To', value: to, onDelete: () => setTo('') },
  ].filter(Boolean);
  const head = [!vehicleId && 'Vehicle', 'Date', 'Type', 'Details', showMoney && 'Amount', 'Accounts', ''].filter(Boolean);

  return (
    <Box>
      {summary && (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(1, 1fr)', md: 'repeat(3, 1fr)' }, mb: 2 }}>
          <Kpi label="With Accounts" value={fmtNum(summary.counts?.pending)} color="warning" hint={showMoney ? fmtMoney(summary.totals?.pending, 0) : undefined} onClick={() => { setStatus('pending'); setPage(0); }} />
          <Kpi label="Approved" value={fmtNum(summary.counts?.approved)} color="success" hint={showMoney ? fmtMoney(summary.totals?.approved, 0) : undefined} onClick={() => { setStatus('approved'); setPage(0); }} />
          <Kpi label="Rejected" value={fmtNum(summary.counts?.rejected)} color="error" hint={summary.counts?.rejected ? 'Correct and send them again' : undefined} onClick={() => { setStatus('rejected'); setPage(0); }} />
        </Box>
      )}
      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, pb: 0.5 }}><TextField size="small" fullWidth value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search details, vehicle, plate or reference" /></Box>
        <FilterPanel chips={chips} onClearAll={() => { setVId(''); setStatus(''); setKind(''); setFrom(''); setTo(''); setPage(0); }}>
          <FilterGroup label="Costs">
            {!vehicleId && <FilterSelect label="Vehicle" width="100%" value={vId} onChange={(v) => { setVId(v); setPage(0); }} options={vehicles.map((v) => ({ value: v.id, label: `${v.code} · ${v.plate_number}` }))} />}
            <FilterSelect label="Type" width="100%" value={kind} onChange={(v) => { setKind(v); setPage(0); }} options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            <FilterSelect label="Accounts" width="100%" value={status} onChange={(v) => { setStatus(v); setPage(0); }} options={['pending', 'approved', 'rejected'].map((s) => ({ value: s, label: ACCOUNTS_STATUS[s].label }))} />
            <TextField label="From" type="date" size="small" value={from} onChange={(e) => { setFrom(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
            <TextField label="To" type="date" size="small" value={to} onChange={(e) => { setTo(e.target.value); setPage(0); }} InputLabelProps={{ shrink: true }} />
          </FilterGroup>
        </FilterPanel>
        <TableContainer>
          <Table size="small">
            <TableHead><TableRow>{head.map((h) => <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.7rem', textTransform: 'uppercase', color: 'text.secondary' }}>{h}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {loading && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><CircularProgress size={26} /></TableCell></TableRow>}
              {!loading && !rows.length && <TableRow><TableCell colSpan={head.length} align="center" sx={{ py: 5 }}><Typography fontWeight={700}>No costs found</Typography></TableCell></TableRow>}
              {!loading && rows.map((r) => (
                <TableRow key={`${r.kind}-${r.id}`} hover>
                  {!vehicleId && <TableCell><Link component="button" underline="hover" onClick={() => navigate(`/erp/fleet/vehicles/${r.vehicle.id}`)}><Typography variant="body2" fontWeight={800}>{r.vehicle.code}</Typography></Link><Typography variant="caption" color="text.secondary" display="block">{r.vehicle.plate_number}</Typography></TableCell>}
                  <TableCell>{fmtDate(r.date)}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={KIND_COLOR[r.kind]} label={r.kind === 'other' ? r.category : KIND_LABEL[r.kind]} /></TableCell>
                  <TableCell sx={{ maxWidth: 320 }}><Typography variant="body2" noWrap title={r.description}>{r.description}</Typography>{r.createdBy && <Typography variant="caption" color="text.secondary">by {r.createdBy}</Typography>}</TableCell>
                  {showMoney && <TableCell sx={{ fontWeight: 700 }}>{fmtMoney(r.amount)}</TableCell>}
                  <TableCell><StatusChip map={ACCOUNTS_STATUS} status={r.status} />{r.status === 'rejected' && <Typography variant="caption" color="error.main" display="block" sx={{ maxWidth: 200 }}>{r.rejectionReason}</Typography>}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {r.fileUrl && <Tooltip title={r.fileName || 'File'}><IconButton size="small" component="a" href={r.fileUrl} target="_blank" rel="noreferrer"><IconPaperclip size={16} /></IconButton></Tooltip>}
                    {canEdit && r.status === 'rejected' && <Tooltip title="Send to Accounts again"><IconButton size="small" onClick={() => resubmit(r)}><IconSend size={16} /></IconButton></Tooltip>}
                    {canEdit && r.status !== 'approved' && <Tooltip title={r.kind === 'other' ? 'Edit' : 'Open on the vehicle'}><IconButton size="small" onClick={() => edit(r)}><IconPencil size={16} /></IconButton></Tooltip>}
                    {hasPermission('fleet.delete') && r.kind === 'other' && r.status !== 'approved' && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => remove(r)}><IconTrash size={16} /></IconButton></Tooltip>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={total} page={page} rowsPerPage={pageSize} rowsPerPageOptions={[10, 25, 50, 100]} onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }} />
      </Paper>
      <CostDialog open={Boolean(editing)} record={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); changed(); }} />
    </Box>
  );
};

const FleetCosts = () => {
  const { hasPermission } = useAuth();
  const [adding, setAdding] = useState(false);
  const [key, setKey] = useState(0);
  return (
    <PageContainer title="Fleet costs">
      <Box sx={{ pb: 4 }}>
        <PageHeader
          title="Fleet costs" subtitle="Fuel, services, fines, Salik, parking, insurance and registration, and where each one stands with Accounts."
          actions={hasPermission('fleet.create') && <Button variant="contained" startIcon={<IconPlus size={18} />} onClick={() => setAdding(true)} sx={{ borderRadius: 2, fontWeight: 700 }}>Add a cost</Button>}
        />
        <CostsPanel reloadKey={key} />
      </Box>
      <CostDialog open={adding} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setKey((k) => k + 1); }} />
    </PageContainer>
  );
};

export default FleetCosts;
