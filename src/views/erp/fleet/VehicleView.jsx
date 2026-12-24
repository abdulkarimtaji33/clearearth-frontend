import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, LinearProgress, Link, Menu, MenuItem, Paper, Stack,
  Tab, Table, TableBody, TableCell, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconArrowLeft, IconChevronDown, IconCoin, IconDroplet, IconPaperclip, IconPencil, IconPlus, IconRoute, IconTool, IconTrash, IconTruck,
} from '@tabler/icons-react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import VehicleDialog from './VehicleDialog';
import { FuelDialog, FuelPanel } from './FuelPage';
import { TripDialog, TripList } from './TripBoard';
import { MaintenancePanel, ServiceDialog } from './MaintenancePage';
import { CostDialog, CostsPanel } from './FleetCosts';
import {
  FilePick, HealthRing, PapersChip, PlateBadge, ReasonDialog, Section, StatusChip, VEHICLE_STATUS, errText, fmtDate, fmtDateTime, fmtKm, fmtMoney, fmtNum, personName, toFormData, useFleetMeta,
} from './fleetShared';

const TABS = ['overview', 'documents', 'trips', 'fuel', 'maintenance', 'costs', 'history'];

const EVENT_ICON = { trip: IconRoute, fuel: IconDroplet, service: IconTool, cost: IconCoin, document: IconPaperclip };

/* ───────────────────────── Papers ───────────────────────── */

const DocumentDialog = ({ open, vehicleId, doc, onClose, onSaved }) => {
  const meta = useFleetMeta();
  const editing = Boolean(doc?.id);
  const [f, setF] = useState({});
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const types = meta?.lookups?.doc_type || [];
  useEffect(() => {
    if (!open) return;
    setError(''); setFile(null);
    setF(editing ? { docType: doc.doc_type, docNumber: doc.doc_number || '', issuer: doc.issuer || '', issueDate: doc.issue_date || '', expiryDate: doc.expiry_date || '', remindDays: doc.remind_days ?? 30, notes: doc.notes || '' }
      : { docType: 'registration', docNumber: '', issuer: '', issueDate: '', expiryDate: '', remindDays: 30, notes: '' });
  }, [open, doc, editing]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      const fd = toFormData(f, 'file', file);
      const res = editing ? await apiService.put(`/fleet/vehicles/${vehicleId}/documents/${doc.id}`, fd) : await apiService.post(`/fleet/vehicles/${vehicleId}/documents`, fd);
      onSaved(res.data);
    } catch (e) { setError(errText(e, 'Could not save the paper')); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: 800 }}>{editing ? 'Edit paper' : 'Add a paper'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField select size="small" fullWidth required label="Type" value={f.docType || ''} onChange={set('docType')}>
              {types.map((t) => <MenuItem key={t.value} value={t.value}>{t.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField size="small" fullWidth label="Number" value={f.docNumber || ''} onChange={set('docNumber')} /></Grid>
          <Grid size={12}><TextField size="small" fullWidth label="Issued by" value={f.issuer || ''} onChange={set('issuer')} placeholder="Insurer, authority…" /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth type="date" label="Issued" value={f.issueDate || ''} onChange={set('issueDate')} InputLabelProps={{ shrink: true }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth type="date" label="Expires" value={f.expiryDate || ''} onChange={set('expiryDate')} InputLabelProps={{ shrink: true }} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField size="small" fullWidth label="Remind me (days before)" value={f.remindDays ?? ''} onChange={set('remindDays')} /></Grid>
          <Grid size={12}><TextField size="small" fullWidth label="Notes" value={f.notes || ''} onChange={set('notes')} /></Grid>
          <Grid size={12}><FilePick label="Attach a copy" file={file} onChange={setFile} existingName={doc?.file_name} /></Grid>
        </Grid>
        {!editing && <Typography variant="caption" color="text.secondary" display="block" mt={1.5}>Adding a new paper of the same type replaces the old one for reminders, and the old one stays in the list.</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={save} disabled={busy || !f.docType} sx={{ borderRadius: 2, fontWeight: 700 }}>{editing ? 'Save' : 'Add paper'}</Button>
      </DialogActions>
    </Dialog>
  );
};

const DocCard = ({ doc, onEdit }) => {
  const theme = useTheme();
  const color = { expired: 'error', soon: 'warning', ok: 'success', none: 'grey' }[doc.state] || 'grey';
  const tone = theme.palette[color].main;
  let pct = null;
  if (doc.issue_date && doc.expiry_date) {
    const total = (new Date(doc.expiry_date) - new Date(doc.issue_date)) / 86400000;
    pct = total > 0 ? Math.min(100, Math.max(0, ((total - doc.days) / total) * 100)) : null;
  }
  return (
    <Paper variant="outlined" onClick={onEdit} role="button" sx={{ p: 2, borderRadius: 3, borderLeft: `4px solid ${tone}`, cursor: 'pointer', '&:hover': { boxShadow: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Box><Typography variant="subtitle2" fontWeight={800}>{doc.typeName}</Typography><Typography variant="caption" color="text.secondary">{doc.doc_number || 'No number'}{doc.issuer ? ` · ${doc.issuer}` : ''}</Typography></Box>
        <Chip size="small" color={color === 'grey' ? 'default' : color} variant={doc.state === 'ok' ? 'outlined' : 'filled'} label={doc.state === 'expired' ? 'Expired' : doc.state === 'soon' ? 'Expiring' : doc.state === 'ok' ? 'Valid' : 'No expiry'} sx={{ fontWeight: 700 }} />
      </Stack>
      {pct != null && <LinearProgress variant="determinate" value={pct} color={color === 'grey' ? 'inherit' : color} sx={{ mt: 1.5, height: 7, borderRadius: 4, bgcolor: alpha(tone, 0.15) }} />}
      <Typography variant="body2" sx={{ mt: 1 }}>
        {doc.expiry_date ? <>Expires <b>{fmtDate(doc.expiry_date)}</b>{doc.days != null && <Typography component="span" variant="body2" color={doc.days < 0 ? 'error.main' : 'text.secondary'}> · {doc.days < 0 ? `${Math.abs(doc.days)} days ago` : `in ${doc.days} days`}</Typography>}</> : 'Does not expire'}
      </Typography>
      {doc.file_url && <Link href={doc.file_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} variant="caption" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mt: 0.5 }}><IconPaperclip size={13} />{doc.file_name || 'Open copy'}</Link>}
    </Paper>
  );
};

/* ───────────────────────── Page ───────────────────────── */

const VehicleView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const meta = useFleetMeta();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'overview';
  const [v, setV] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [dlg, setDlg] = useState(null);
  const [statusMenu, setStatusMenu] = useState(null);
  const [statusAsk, setStatusAsk] = useState(null);
  const [addMenu, setAddMenu] = useState(null);
  const [key, setKey] = useState(0);
  const canEdit = hasPermission('fleet.update');
  const canCreate = hasPermission('fleet.create');
  const showMoney = meta?.showMoney !== false;

  const load = useCallback(async () => {
    try { setError(''); const res = await apiService.get(`/fleet/vehicles/${id}`); setV(res.data); }
    catch (e) { setError(errText(e, 'Could not load this vehicle')); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const changed = () => { setKey((k) => k + 1); load(); };
  const closeDlg = () => setDlg(null);
  const setTab = (t) => setParams(t === 'overview' ? {} : { tab: t });

  if (loading) return <PageContainer title="Vehicle"><Box display="flex" justifyContent="center" py={10}><CircularProgress /></Box></PageContainer>;
  if (!v) return <PageContainer title="Vehicle"><Alert severity="error">{error || 'Not found'}</Alert></PageContainer>;

  const statusColor = theme.palette[VEHICLE_STATUS[v.status]?.color === 'default' ? 'grey' : VEHICLE_STATUS[v.status]?.color || 'primary']?.main;
  const details = [
    ['Make and model', [v.make, v.model].filter(Boolean).join(' ') || '—'], ['Year', v.year || '—'], ['Type', v.vehicle_type || '—'], ['Fuel', v.fuel_type || '—'], ['Colour', v.color || '—'],
    ['Chassis / VIN', v.vin || '—'], ['Engine number', v.engine_no || '—'],
    ['Ownership', { owned: 'Owned', leased: 'Leased', rented: 'Rented' }[v.ownership] || v.ownership],
    ...(v.ownership !== 'owned' ? [['Lessor', v.lessor || '—'], ['Lease ends', fmtDate(v.lease_end)]] : [['Purchased', fmtDate(v.purchase_date)], ...(showMoney && v.purchase_price != null ? [['Purchase price', fmtMoney(v.purchase_price)]] : [])]),
    ['Load capacity', v.capacity_kg != null ? `${fmtNum(v.capacity_kg)} kg` : '—'], ['Volume', v.capacity_cbm != null ? `${fmtNum(v.capacity_cbm, 1)} m³` : '—'], ['Fuel tank', v.tank_litres != null ? `${fmtNum(v.tank_litres)} L` : '—'],
    ['Parked at', v.base?.name || '—'],
  ];
  const stateChange = Object.entries(VEHICLE_STATUS).filter(([k]) => ['available', 'out_of_service', 'retired'].includes(k) && k !== v.status);

  return (
    <PageContainer title={v.code}>
      <Box sx={{ pb: 4 }}>
        <Paper variant="outlined" sx={{ borderRadius: 3, mb: 2.5, overflow: 'hidden', borderTop: `4px solid ${statusColor}` }}>
          <Box sx={{ p: { xs: 2, md: 2.5 } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
              <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
                <Button variant="outlined" startIcon={<IconArrowLeft size={18} />} onClick={() => navigate('/erp/fleet/vehicles')} sx={{ borderRadius: 2 }}>Back</Button>
                <Avatar variant="rounded" src={v.photo_url || undefined} sx={{ width: 64, height: 64, bgcolor: alpha(statusColor, 0.12), color: statusColor, borderRadius: 2 }}><IconTruck size={30} /></Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <PlateBadge vehicle={v} />
                    <StatusChip status={v.status} size="medium" />
                    <PapersChip state={v.papers} />
                  </Stack>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.75 }}>{v.code} · {[v.make, v.model, v.year].filter(Boolean).join(' ') || v.vehicle_type || 'Vehicle'}</Typography>
                  <Typography variant="body2" color="text.secondary">{fmtKm(v.odometer)}{v.defaultDriver ? ` · Usual driver ${personName(v.defaultDriver)}` : ''}{v.base ? ` · ${v.base.name}` : ''}</Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                <Tooltip title={v.health.issues.length ? v.health.issues.map((i) => i.text).join(' · ') : 'No problems found'}><Box><HealthRing health={v.health} size={56} /></Box></Tooltip>
                {canEdit && (
                  <>
                    <Button variant="outlined" endIcon={<IconChevronDown size={16} />} onClick={(e) => setStatusMenu(e.currentTarget)} sx={{ borderRadius: 2 }}>Status</Button>
                    <Menu anchorEl={statusMenu} open={Boolean(statusMenu)} onClose={() => setStatusMenu(null)}>
                      {stateChange.map(([k, s]) => <MenuItem key={k} onClick={() => { setStatusMenu(null); setStatusAsk(k); }}>Mark as {s.label.toLowerCase()}</MenuItem>)}
                      {hasPermission('fleet.delete') && <MenuItem sx={{ color: 'error.main' }} onClick={async () => { setStatusMenu(null); if (!window.confirm(`Delete ${v.code}? This only works for a vehicle with no trips or costs.`)) return; try { await apiService.delete(`/fleet/vehicles/${v.id}`); navigate('/erp/fleet/vehicles'); } catch (e) { setError(errText(e)); } }}>Delete vehicle</MenuItem>}
                    </Menu>
                    <Button variant="outlined" startIcon={<IconPencil size={16} />} onClick={() => setEditing(true)} sx={{ borderRadius: 2 }}>Edit</Button>
                  </>
                )}
                {canCreate && (
                  <>
                    <Button variant="contained" startIcon={<IconPlus size={16} />} endIcon={<IconChevronDown size={16} />} onClick={(e) => setAddMenu(e.currentTarget)} sx={{ borderRadius: 2, fontWeight: 700 }}>Add</Button>
                    <Menu anchorEl={addMenu} open={Boolean(addMenu)} onClose={() => setAddMenu(null)}>
                      {[['fuel', 'Log fuel', IconDroplet], ['trip', 'Plan a trip', IconRoute], ['service', 'Schedule or record a service', IconTool], ['cost', 'Add a cost (fine, Salik…)', IconCoin], ['doc', 'Add a paper', IconPaperclip]].map(([k, l, Icon]) => (
                        <MenuItem key={k} onClick={() => { setAddMenu(null); setDlg({ type: k }); }}><Icon size={17} style={{ marginRight: 10 }} />{l}</MenuItem>
                      ))}
                    </Menu>
                  </>
                )}
              </Stack>
            </Stack>
          </Box>
          <Tabs value={tab} onChange={(_, t) => setTab(t)} variant="scrollable" scrollButtons="auto" sx={{ px: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
            {[['overview', 'Overview'], ['documents', `Papers${v.currentDocuments.some((d) => d.state === 'expired') ? ' ⚠' : ''}`], ['trips', 'Trips'], ['fuel', 'Fuel'], ['maintenance', 'Maintenance'], ['costs', 'Costs'], ['history', 'History']].map(([k, l]) => <Tab key={k} value={k} label={l} sx={{ textTransform: 'none', fontWeight: 700 }} />)}
          </Tabs>
        </Paper>

        {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

        {tab === 'overview' && (
          <Grid container spacing={2.5}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Section title="Details" pad={0}>
                <Table size="small"><TableBody>{details.map(([l, val]) => <TableRow key={l}><TableCell sx={{ color: 'text.secondary', fontWeight: 600, width: 190, border: 0, py: 0.8, pl: 2.5 }}>{l}</TableCell><TableCell sx={{ border: 0, py: 0.8, fontWeight: 600 }}>{val}</TableCell></TableRow>)}</TableBody></Table>
                {v.notes && <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, pb: 2 }}>{v.notes}</Typography>}
              </Section>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Stack spacing={2.5}>
                <Section title="Right now">
                  {v.currentTrip ? (
                    <Box><Chip size="small" color="info" label="On a trip" sx={{ fontWeight: 700, mb: 0.75 }} /><Typography variant="body2" fontWeight={700}>{v.currentTrip.title || 'Trip'}</Typography><Typography variant="caption" color="text.secondary">{personName(v.currentTrip.driver) || 'No driver'} · since {fmtDateTime(v.currentTrip.actual_start)}</Typography></Box>
                  ) : v.openService ? (
                    <Box><Chip size="small" color="warning" label="In the workshop" sx={{ fontWeight: 700, mb: 0.75 }} /><Typography variant="body2" fontWeight={700}>{v.openService.service_type}</Typography><Typography variant="caption" color="text.secondary">{v.openService.workshop || 'Workshop not recorded'} · since {fmtDateTime(v.openService.downtime_start)}</Typography></Box>
                  ) : <Typography variant="body2" color="text.secondary">{v.status === 'available' ? 'Parked and ready to go.' : VEHICLE_STATUS[v.status]?.label}</Typography>}
                </Section>
                <Section title="Health" subtitle={`${v.health.score} out of 100`}>
                  {!v.health.issues.length ? <Alert severity="success" sx={{ borderRadius: 2 }}>No problems found. Papers are valid and services are on track.</Alert> : (
                    <Stack spacing={1}>{v.health.issues.map((i, n) => <Alert key={n} severity={i.severity === 'high' ? 'error' : i.severity === 'medium' ? 'warning' : 'info'} sx={{ borderRadius: 2, py: 0 }}>{i.text}</Alert>)}</Stack>
                  )}
                </Section>
                <Section title="Fuel efficiency">
                  <Typography variant="h4" fontWeight={900}>{v.fuelSummary.avgKmPerL90 != null ? v.fuelSummary.avgKmPerL90.toFixed(1) : v.fuelSummary.avgKmPerL != null ? v.fuelSummary.avgKmPerL.toFixed(1) : '—'} <Typography component="span" variant="body2" color="text.secondary" fontWeight={600}>km per litre</Typography></Typography>
                  <Typography variant="caption" color="text.secondary">Measured between full-tank fills over the last 90 days.</Typography>
                </Section>
                {v.assignments.length > 0 && (
                  <Section title="Driver history" pad={0}>
                    {v.assignments.map((a) => <Stack key={a.id} direction="row" justifyContent="space-between" sx={{ px: 2.5, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}><Typography variant="body2" fontWeight={700}>{personName(a.driver)}</Typography><Typography variant="caption" color="text.secondary">{fmtDate(a.from_date)} – {a.to_date ? fmtDate(a.to_date) : 'now'}</Typography></Stack>)}
                  </Section>
                )}
              </Stack>
            </Grid>
          </Grid>
        )}

        {tab === 'documents' && (
          <Box>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
              <Typography variant="subtitle1" fontWeight={800}>Current papers</Typography>
              {canCreate && <Button size="small" variant="contained" startIcon={<IconPlus size={16} />} onClick={() => setDlg({ type: 'doc' })} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 700 }}>Add a paper</Button>}
            </Stack>
            {!v.currentDocuments.length ? (
              <Paper variant="outlined" sx={{ borderRadius: 3, p: 5, textAlign: 'center' }}><Typography fontWeight={800}>No papers recorded</Typography><Typography variant="body2" color="text.secondary">Add the registration (Mulkiya), insurance and permits so you are reminded before they expire.</Typography></Paper>
            ) : (
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', xl: 'repeat(3, 1fr)' }, mb: 3 }}>
                {v.currentDocuments.map((d) => <DocCard key={d.id} doc={d} onEdit={() => canEdit && setDlg({ type: 'doc', doc: v.documents.find((x) => x.id === d.id) })} />)}
              </Box>
            )}
            {v.documents.length > v.currentDocuments.length && (
              <Section title="Earlier papers" subtitle="Replaced by a newer paper of the same type" pad={0}>
                <Table size="small"><TableBody>
                  {v.documents.filter((d) => !v.currentDocuments.some((c) => c.id === d.id)).map((d) => (
                    <TableRow key={d.id} hover>
                      <TableCell sx={{ fontWeight: 700 }}>{d.typeName}</TableCell><TableCell>{d.doc_number || '—'}</TableCell><TableCell>{fmtDate(d.issue_date)} – {fmtDate(d.expiry_date)}</TableCell>
                      <TableCell align="right">{d.file_url && <IconButton size="small" component="a" href={d.file_url} target="_blank" rel="noreferrer"><IconPaperclip size={16} /></IconButton>}{hasPermission('fleet.delete') && <IconButton size="small" color="error" onClick={async () => { if (window.confirm('Remove this paper?')) { try { await apiService.delete(`/fleet/vehicles/${v.id}/documents/${d.id}`); changed(); } catch (e) { setError(errText(e)); } } }}><IconTrash size={16} /></IconButton>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody></Table>
              </Section>
            )}
          </Box>
        )}

        {tab === 'trips' && <TripList vehicleId={v.id} reloadKey={key} onChanged={load} />}
        {tab === 'fuel' && <FuelPanel vehicleId={v.id} reloadKey={key} onChanged={load} />}
        {tab === 'maintenance' && <MaintenancePanel vehicle={v} plans={v.plans} reloadKey={key} onChanged={changed} />}
        {tab === 'costs' && <CostsPanel vehicleId={v.id} reloadKey={key} onChanged={load} />}

        {tab === 'history' && (
          <Section title="History" subtitle="Everything that happened to this vehicle" pad={0}>
            {!v.events.length ? <Typography variant="body2" color="text.secondary" sx={{ p: 2.5 }}>Nothing yet.</Typography> : v.events.map((e) => {
              const Icon = EVENT_ICON[e.action] || IconTruck;
              return (
                <Stack key={e.id} direction="row" spacing={1.5} alignItems="flex-start" sx={{ px: 2.5, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Avatar sx={{ width: 30, height: 30, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' }}><Icon size={16} /></Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" fontWeight={e.action === 'override' ? 800 : 600} color={e.action === 'override' ? 'warning.main' : 'text.primary'}>{e.notes}</Typography><Typography variant="caption" color="text.secondary">{e.user ? personName(e.user) : 'System'} · {fmtDateTime(e.created_at)}</Typography></Box>
                </Stack>
              );
            })}
          </Section>
        )}
      </Box>

      <VehicleDialog open={editing} vehicle={v} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); changed(); }} />
      <FuelDialog open={dlg?.type === 'fuel'} vehicleId={v.id} onClose={closeDlg} onSaved={() => { closeDlg(); changed(); setTab('fuel'); }} />
      <TripDialog open={dlg?.type === 'trip'} vehicleId={v.id} onClose={closeDlg} onSaved={() => { closeDlg(); changed(); setTab('trips'); }} />
      <ServiceDialog open={dlg?.type === 'service'} mode="create" vehicleId={v.id} onClose={closeDlg} onSaved={() => { closeDlg(); changed(); setTab('maintenance'); }} />
      <CostDialog open={dlg?.type === 'cost'} vehicleId={v.id} onClose={closeDlg} onSaved={() => { closeDlg(); changed(); setTab('costs'); }} />
      <DocumentDialog open={dlg?.type === 'doc'} vehicleId={v.id} doc={dlg?.doc} onClose={closeDlg} onSaved={() => { closeDlg(); changed(); setTab('documents'); }} />
      <ReasonDialog
        open={Boolean(statusAsk)} title={`Mark ${v.code} as ${VEHICLE_STATUS[statusAsk]?.label?.toLowerCase() || ''}`} required={false} confirmLabel="Confirm" color="primary"
        text={statusAsk === 'retired' ? 'A retired vehicle cannot be booked. Its history stays on record.' : statusAsk === 'out_of_service' ? 'It cannot be booked while it is out of service.' : undefined}
        onClose={() => setStatusAsk(null)}
        onConfirm={async (note) => { try { await apiService.post(`/fleet/vehicles/${v.id}/status`, { status: statusAsk, note }); setStatusAsk(null); changed(); } catch (e) { setError(errText(e)); setStatusAsk(null); } }}
      />
    </PageContainer>
  );
};

export default VehicleView;
