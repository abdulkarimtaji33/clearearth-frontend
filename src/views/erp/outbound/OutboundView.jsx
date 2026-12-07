import React, { useEffect, useMemo, useState } from 'react';
import {
  Box, Typography, Button, Stack, Paper, Chip, Alert, CircularProgress, Grid, TextField, Autocomplete,
  ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell, TableHead, TableRow, IconButton, Divider, Link,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconArrowLeft, IconDownload, IconDeviceFloppy, IconPlus, IconTrash, IconTruckDelivery, IconHistory,
  IconPackage, IconBriefcase, IconBuilding, IconHammer,
} from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import PickupDatePanel from '../../../components/erp/PickupDatePanel';
import apiService from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { OUTBOUND_STATUS, OUTBOUND_TYPE } from './OutboundList';
import { getClientLabel } from '../grn/grnDisplayHelpers';
import BatchPicker from './BatchPicker';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EVENT_LABEL = {
  created: 'Created', updated: 'Details saved', gatepass_issued: 'Gatepass issued', delivery_requested: 'Delivery date requested',
  delivery_confirmed: 'Delivery date confirmed', delivery_reschedule_requested: 'Reschedule requested',
};
const Ref = ({ icon: Icon, label, children }) => (
  <Stack direction="row" spacing={1.25} alignItems="flex-start">
    <Icon size={18} style={{ marginTop: 2, opacity: 0.6 }} />
    <Box>
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Typography>
      <Box>{children}</Box>
    </Box>
  </Stack>
);

const OutboundView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('outbound.update');
  const canSchedule = hasPermission('outbound.schedule');

  const [ob, setOb] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [companies, setCompanies] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [type, setType] = useState('');
  const [company, setCompany] = useState(null);
  const [supplier, setSupplier] = useState(null);
  const [vehicleNo, setVehicleNo] = useState('');
  const [personInCharge, setPersonInCharge] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([]);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState({});
  const [reqDate, setReqDate] = useState('');
  const [reqNote, setReqNote] = useState('');

  const hydrate = (o) => {
    setOb(o);
    setType(o.outbound_type || '');
    setCompany(o.company ? { id: o.company.id, company_name: o.company.company_name } : null);
    setSupplier(o.supplier ? { id: o.supplier.id, company_name: o.supplier.company_name } : null);
    setVehicleNo(o.vehicle_no || '');
    setPersonInCharge(o.person_in_charge || '');
    setDescription(o.description || '');
    setLines((o.items || []).map((i) => ({
      batchId: i.warehouse_batch_id, batchCode: i.batch?.batch_code || null, itemName: i.item_name || '', unitOfMeasure: i.unit_of_measure || '',
      quantity: String(Number(i.quantity ?? 0)), unitValue: i.unit_value != null ? String(i.unit_value) : '',
    })));
    setPicked({});
    setPicking(false);
  };

  const load = async () => {
    try {
      setLoading(true);
      const res = await apiService.getOutbound(id);
      if (res.success) hydrate(res.data); else setError(res.message || 'Not found');
    } catch (e) { setError(e.message); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  useEffect(() => {
    apiService.getOutboundParties().then((r) => {
      setCompanies(Array.isArray(r.data?.companies) ? r.data.companies : []);
      setSuppliers(Array.isArray(r.data?.suppliers) ? r.data.suppliers : []);
    }).catch(() => {});
  }, []);

  const completed = ob?.status === 'completed';
  const isFoc = ob?.deal?.deal_type === 'free_of_charge';
  const isSale = type === 'sale';
  const showValue = isSale || isFoc;
  const editable = canUpdate && !completed;
  const total = useMemo(() => lines.reduce((s, l) => s + (parseFloat(l.quantity) || 0) * (parseFloat(l.unitValue) || 0), 0), [lines]);

  const setLine = (i, k, v) => setLines((p) => p.map((l, idx) => (idx === i ? { ...l, [k]: v } : l)));

  const save = async () => {
    setError(''); setNotice('');
    try {
      setSaving(true);
      const payload = { vehicleNo, personInCharge, description };
      if (!completed) {
        payload.outboundType = type || null;
        payload.companyId = isSale ? company?.id || null : null;
        payload.supplierId = type && !isSale ? supplier?.id || null : null;
        payload.lines = lines.map((l) => ({ batchId: l.batchId, quantity: parseFloat(l.quantity), unitValue: l.unitValue === '' ? null : parseFloat(l.unitValue) }));
      }
      const res = await apiService.updateOutbound(id, payload);
      if (res.success) {
        hydrate(res.data);
        setNotice(!completed && type ? `Saved. Gatepass ${res.data.gatepass_number} was created.` : 'Saved.');
      } else setError(res.message || 'Could not save');
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const addPicked = () => {
    setLines((current) => [
      ...current,
      ...Object.values(picked).filter((p) => !current.some((l) => l.batchId === p.batch.id)).map((p) => ({
        batchId: p.batch.id, batchCode: p.batch.batch_code, itemName: p.batch.item_name, unitOfMeasure: p.batch.unit_of_measure || '', quantity: String(p.quantity), unitValue: '',
      })),
    ]);
    setPicked({});
    setPicking(false);
  };

  const run = async (fn) => {
    setError(''); setNotice('');
    try { setBusy(true); const res = await fn(); if (res.success) hydrate(res.data); else setError(res.message); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (loading) return <Box sx={{ py: 10, textAlign: 'center' }}><CircularProgress /></Box>;
  if (!ob) return <PageContainer title="Outbound"><Alert severity="error">{error || 'Outbound entry not found'}</Alert></PageContainer>;

  const st = OUTBOUND_STATUS[ob.status] || { label: ob.status, color: 'default' };
  const deliveryEntity = {
    pickup_date_status: ob.delivery_date_status, requested_pickup_date: ob.requested_delivery_date,
    confirmed_pickup_date: ob.confirmed_delivery_date, pickup_reschedule_note: ob.delivery_reschedule_note, request_note: ob.delivery_notes,
  };
  const partyOptions = isSale ? companies : suppliers;
  const partyValue = isSale ? company : supplier;

  return (
    <PageContainer title={`Outbound ${ob.outbound_number}`} description="Outbound entry">
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2} mb={2.5}>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <IconButton onClick={() => navigate('/erp/outbound')}><IconArrowLeft size={20} /></IconButton>
          <Box sx={{ width: 46, height: 46, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <IconTruckDelivery size={24} color={theme.palette.primary.main} />
          </Box>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
              <Typography variant="h4" fontWeight={800}>{ob.outbound_number}</Typography>
              <Chip size="small" label={st.label} color={st.color} sx={{ fontWeight: 700 }} />
              {ob.outbound_type && <Chip size="small" variant="outlined" label={OUTBOUND_TYPE[ob.outbound_type]} sx={{ fontWeight: 600 }} />}
              {isFoc && <Chip size="small" color="info" label="Free of cost" sx={{ fontWeight: 600 }} />}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {ob.gatepass_number ? `Gatepass ${ob.gatepass_number}` : 'No gatepass yet. It is created when you save with a type.'}
            </Typography>
          </Box>
        </Stack>
        {ob.gatepass_number && (
          <Button variant="outlined" startIcon={<IconDownload size={18} />} onClick={() => apiService.downloadGatepassPdf(ob.id, ob.gatepass_number).catch((e) => setError(e.message))}>
            Download gatepass
          </Button>
        )}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}

      <Paper variant="outlined" sx={{ p: 2.5, mb: 2.5, borderRadius: 3 }}>
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Ref icon={IconPackage} label="GRN">
              <Link component="button" variant="body2" fontWeight={700} underline="hover" onClick={() => navigate(`/erp/grn/view/${ob.grn_id}`)}>{ob.grn?.grn_number || `#${ob.grn_id}`}</Link>
              <Typography variant="caption" color="text.secondary" display="block">
                {ob.grn?.disposed_without_facility ? 'Disposed without coming to the facility' : (ob.grn?.storageFacility?.name ? `Stored at ${ob.grn.storageFacility.name}` : 'Facility not set')}
              </Typography>
            </Ref>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Ref icon={IconBriefcase} label="Deal">
              {ob.deal ? (
                <Link component="button" variant="body2" fontWeight={700} underline="hover" onClick={() => navigate(`/erp/deals/view/${ob.deal.id}`)}>{ob.deal.deal_number} {ob.deal.title}</Link>
              ) : <Typography variant="body2">—</Typography>}
            </Ref>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Ref icon={IconBuilding} label="Client / Lead"><Typography variant="body2" fontWeight={700}>{getClientLabel(ob.deal)}</Typography></Ref>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Ref icon={IconHammer} label="Work order">
              {ob.work_order_id ? (
                <Link component="button" variant="body2" underline="hover" onClick={() => navigate(`/erp/work-orders/view/${ob.work_order_id}`)}>{ob.workOrder?.title || `#${ob.work_order_id}`}</Link>
              ) : <Typography variant="body2">—</Typography>}
            </Ref>
          </Grid>
        </Grid>
      </Paper>

      {/* Delivery date: sales request it, operations confirm or ask for another date */}
      {ob.requested_delivery_date ? (
        <PickupDatePanel
          label="Delivery"
          entity={deliveryEntity}
          isOperations={canUpdate}
          isPreparer={canSchedule}
          loading={busy}
          onConfirm={() => run(() => apiService.confirmOutboundDelivery(id))}
          onRequestReschedule={(note) => run(() => apiService.requestOutboundReschedule(id, note))}
          onReschedule={(date) => run(() => apiService.requestOutboundDelivery(id, { date, notes: ob.delivery_notes || '' }))}
        />
      ) : canSchedule ? (
        <Paper variant="outlined" sx={{ p: 2.5, mb: 2.5, borderRadius: 3 }}>
          <Typography variant="subtitle2" fontWeight={800} mb={0.5}>Request a delivery date</Typography>
          <Typography variant="body2" color="text.secondary" mb={1.5}>Tell operations when the customer needs this delivered, the same way you schedule a pickup. Operations confirm it or ask for another date.</Typography>
          <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="flex-start" useFlexGap>
            <TextField size="small" type="date" label="Delivery date" value={reqDate} onChange={(e) => setReqDate(e.target.value)} InputLabelProps={{ shrink: true }} />
            <TextField size="small" label="Note for operations (optional)" value={reqNote} onChange={(e) => setReqNote(e.target.value)} sx={{ minWidth: 320 }} />
            <Button variant="contained" disabled={!reqDate || busy} onClick={() => run(() => apiService.requestOutboundDelivery(id, { date: reqDate, notes: reqNote }))}>Request delivery</Button>
          </Stack>
        </Paper>
      ) : null}

      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', mb: 2.5 }}>
        <Box sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Typography variant="subtitle2" fontWeight={800}>Outbound details</Typography>
        </Box>
        <Box sx={{ p: 2.5 }}>
          {completed && <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>The gatepass is issued, so the type, party and items are locked. You can still update the vehicle, person in charge and description.</Alert>}
          <Typography variant="caption" color="text.secondary" fontWeight={700}>OUTBOUND TYPE</Typography>
          <Box mb={2} mt={0.5}>
            <ToggleButtonGroup
              exclusive size="small" color="primary" value={type || null} disabled={!editable}
              onChange={(_, v) => setType(v || '')}
            >
              <ToggleButton value="sale" sx={{ px: 2.5 }}>Sale</ToggleButton>
              <ToggleButton value="disposed" sx={{ px: 2.5 }}>Disposed</ToggleButton>
              <ToggleButton value="free_service" sx={{ px: 2.5 }}>Free service</ToggleButton>
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary" display="block" mt={0.75}>
              {type === 'sale' && 'Sale: a gatepass is created for the client.'}
              {type === 'disposed' && 'Disposed: a gatepass is created for the vendor.'}
              {type === 'free_service' && 'Free service: handled as a disposal, so pick the vendor and enter the same details.'}
              {!type && 'Choose Sale, Disposed or Free service to create the gatepass. Leave it empty to just save details for later.'}
            </Typography>
          </Box>

          {type && (
            <Autocomplete
              sx={{ mb: 2 }} disabled={!editable} options={partyOptions} value={partyValue}
              getOptionLabel={(o) => o?.company_name || ''} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, v) => (isSale ? setCompany(v) : setSupplier(v))}
              renderInput={(p) => <TextField {...p} label={isSale ? 'Client' : 'Vendor'} required helperText={isSale ? 'The client the goods are sold to' : 'The vendor the goods are handed to'} />}
            />
          )}

          <Grid container spacing={2} mb={2}>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Vehicle no" required={Boolean(type)} value={vehicleNo} onChange={(e) => setVehicleNo(e.target.value)} disabled={!canUpdate} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Person in charge" required={Boolean(type)} value={personInCharge} onChange={(e) => setPersonInCharge(e.target.value)} disabled={!canUpdate} /></Grid>
          </Grid>

          <Typography variant="caption" color="text.secondary" fontWeight={700}>MATERIAL FROM THE WAREHOUSE</Typography>
          <Table size="small" sx={{ mb: 1 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Batch</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Item</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 160 }}>Quantity</TableCell>
                {showValue && <TableCell sx={{ fontWeight: 700, width: 170 }} align="right">{isFoc ? 'Value of Material (VoM) / unit' : 'Price / unit'} ({ob?.currency || 'AED'})</TableCell>}
                {showValue && <TableCell sx={{ fontWeight: 700, width: 120 }} align="right">Total ({ob?.currency || 'AED'})</TableCell>}
                {editable && <TableCell sx={{ width: 48 }} />}
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.map((l, i) => (
                <TableRow key={l.batchId || i}>
                  <TableCell>
                    {l.batchId ? (
                      <Link component="button" variant="body2" fontWeight={700} underline="hover" sx={{ fontFamily: 'monospace' }} onClick={() => navigate(`/erp/warehouse/batch/${l.batchId}`)}>{l.batchCode || `#${l.batchId}`}</Link>
                    ) : '—'}
                  </TableCell>
                  <TableCell>{l.itemName}</TableCell>
                  <TableCell>
                    {editable ? (
                      <TextField size="small" type="number" inputProps={{ min: 0, step: 'any' }} value={l.quantity} onChange={(e) => setLine(i, 'quantity', e.target.value)} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">{l.unitOfMeasure}</Typography> }} />
                    ) : `${l.quantity} ${l.unitOfMeasure}`}
                  </TableCell>
                  {showValue && <TableCell align="right"><TextField size="small" type="number" inputProps={{ min: 0, step: 'any' }} value={l.unitValue} onChange={(e) => setLine(i, 'unitValue', e.target.value)} disabled={!editable} /></TableCell>}
                  {showValue && <TableCell align="right">{fmt((parseFloat(l.quantity) || 0) * (parseFloat(l.unitValue) || 0))}</TableCell>}
                  {editable && <TableCell><IconButton size="small" aria-label="Remove line" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))}><IconTrash size={16} /></IconButton></TableCell>}
                </TableRow>
              ))}
              {showValue && lines.length > 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="right" sx={{ fontWeight: 800 }}>Total value ({ob?.currency || 'AED'})</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 800 }}>{fmt(total)}</TableCell>
                  {editable && <TableCell />}
                </TableRow>
              )}
            </TableBody>
          </Table>
          {editable && !picking && <Button size="small" startIcon={<IconPlus size={16} />} onClick={() => setPicking(true)}>Add material</Button>}
          {editable && picking && (
            <Box sx={{ mt: 1 }}>
              <BatchPicker selected={picked} onChange={setPicked} excludeOutboundId={ob.id} />
              <Stack direction="row" spacing={1} mt={1}>
                <Button size="small" variant="contained" disabled={!Object.keys(picked).length} onClick={addPicked}>Add selected</Button>
                <Button size="small" onClick={() => { setPicking(false); setPicked({}); }}>Cancel</Button>
              </Stack>
            </Box>
          )}
          {isFoc && isSale && <Alert severity="info" sx={{ mt: 1.5, borderRadius: 2 }}>This stock came in free of cost, with no value. Enter its Value of Material (VoM) per unit before selling it.</Alert>}

          <TextField fullWidth multiline rows={2} sx={{ mt: 2 }} label="Description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={!canUpdate} />

          {canUpdate && (
            <Stack direction="row" justifyContent="flex-end" mt={2.5}>
              <Button variant="contained" size="large" startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <IconDeviceFloppy size={18} />} disabled={saving} onClick={save}>
                {completed ? 'Save changes' : type ? 'Save and create gatepass' : 'Save details'}
              </Button>
            </Stack>
          )}
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', mb: 2.5 }}>
        <Box sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
          <Stack direction="row" spacing={1} alignItems="center"><IconHistory size={18} /><Typography variant="subtitle2" fontWeight={800}>History</Typography></Stack>
        </Box>
        <Box sx={{ p: 2.5 }}>
          {(ob.events || []).length === 0 ? <Typography variant="body2" color="text.secondary">No history yet.</Typography> : (ob.events || []).map((e, idx) => (
            <Box key={e.id}>
              {idx > 0 && <Divider sx={{ my: 1 }} />}
              <Typography variant="body2" fontWeight={700}>{EVENT_LABEL[e.action] || e.action}</Typography>
              <Typography variant="caption" color="text.secondary">
                {[e.user?.first_name, e.user?.last_name].filter(Boolean).join(' ') || 'System'} · {String(e.created_at || '').replace('T', ' ').slice(0, 16)}{e.detail ? ` · ${e.detail}` : ''}
              </Typography>
            </Box>
          ))}
        </Box>
      </Paper>
    </PageContainer>
  );
};

export default OutboundView;
