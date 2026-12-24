import React, { useEffect, useMemo, useState } from 'react';
import {
  Box, Typography, Button, Stack, Paper, Chip, Alert, CircularProgress, Grid, TextField, Autocomplete,
  ToggleButton, ToggleButtonGroup, Table, TableBody, TableCell, TableHead, TableRow, IconButton, Divider, Link,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconTags, IconArrowLeft, IconDownload, IconDeviceFloppy, IconPlus, IconTrash, IconTruckDelivery, IconHistory,
} from '@tabler/icons-react';
import { useNavigate, useParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { VehicleNoField } from '../fleet/VehiclePicker';
import { useAuth } from '../../../context/AuthContext';
import { OUTBOUND_STATUS, OUTBOUND_TYPE } from './OutboundList';
import BatchPicker from './BatchPicker';
import GatepassTagsDialog from './GatepassTagsDialog';
import AssetPicker from './AssetPicker';
import AddCompanyDialog from '../../../components/erp/AddCompanyDialog';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const EVENT_LABEL = {
  created: 'Created', updated: 'Details saved', gatepass_issued: 'Gatepass issued', delivery_requested: 'Delivery date requested',
  delivery_confirmed: 'Delivery date confirmed', delivery_reschedule_requested: 'Reschedule requested', gatepass_tags: 'Gatepass tags changed',
};
const OutboundView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const canUpdate = hasPermission('outbound.update');

  const [ob, setOb] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [companies, setCompanies] = useState([]);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [suppliers, setSuppliers] = useState([]);

  const [type, setType] = useState('');
  const [company, setCompany] = useState(null);
  const [supplier, setSupplier] = useState(null);
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleId, setVehicleId] = useState(null);
  const [personInCharge, setPersonInCharge] = useState('');
  const [description, setDescription] = useState('');
  const [lines, setLines] = useState([]);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState({});
  const [pickedAssets, setPickedAssets] = useState({});
  const [reqDate, setReqDate] = useState('');
  const [reqNote, setReqNote] = useState('');

  const hydrate = (o) => {
    setOb(o);
    setType(o.outbound_type || '');
    setCompany(o.company ? { id: o.company.id, company_name: o.company.company_name } : null);
    setSupplier(o.supplier ? { id: o.supplier.id, company_name: o.supplier.company_name } : null);
    setVehicleNo(o.vehicle_no || '');
    setVehicleId(o.vehicle_id || null);
    setPersonInCharge(o.person_in_charge || '');
    setDescription(o.description || '');
    setLines((o.items || []).map((i) => ({
      assetId: i.asset_id || null, batchId: i.warehouse_batch_id, batchCode: i.batch?.batch_code || null, grn: i.batch?.grn || null, deal: i.batch?.deal || null, client: i.batch?.customer_name || null, itemName: i.item_name || '', unitOfMeasure: i.unit_of_measure || '',
      quantity: String(Number(i.quantity ?? 0)), unitValue: i.unit_value != null ? String(i.unit_value) : '',
    })));
    setPicked({});
    setPickedAssets({});
    setPicking(false);
    setReqDate(o.confirmed_delivery_date ? String(o.confirmed_delivery_date).slice(0, 10) : '');
    setReqNote(o.delivery_notes || '');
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
      const payload = { vehicleNo, vehicleId: vehicleId || null, personInCharge, description };
      if (!completed) {
        payload.outboundType = type || null;
        payload.companyId = isSale ? company?.id || null : null;
        payload.supplierId = type && !isSale ? supplier?.id || null : null;
        payload.lines = lines.map((l) => ({ batchId: l.batchId, assetId: l.assetId || undefined, quantity: l.assetId ? 1 : parseFloat(l.quantity), unitValue: l.unitValue === '' ? null : parseFloat(l.unitValue) }));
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
        batchId: p.batch.id, batchCode: p.batch.batch_code, client: p.batch.customer_name, grn: p.batch.grn || null, deal: p.batch.deal || null, itemName: p.batch.item_name, unitOfMeasure: p.batch.unit_of_measure || '', quantity: String(p.quantity), unitValue: '',
      })),
    ]);
    setLines((current) => [
      ...current,
      ...Object.values(pickedAssets).filter((p) => !current.some((l) => l.assetId === p.asset.id)).map((p) => ({
        assetId: p.asset.id, batchId: p.asset.warehouse_batch_id, batchCode: p.asset.batch?.batch_code || null, grn: p.asset.grn || null, deal: null, client: p.asset.batch?.customer_name || null,
        itemName: `${p.asset.item_name} · ${p.asset.asset_code}${p.asset.serial_number ? ` · SN ${p.asset.serial_number}` : ''}`, unitOfMeasure: 'unit', quantity: '1', unitValue: p.price,
      })),
    ]);
    setPicked({});
    setPickedAssets({});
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
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {canUpdate && <Button variant="text" startIcon={<IconTags size={18} />} onClick={() => setTagsOpen(true)}>Gatepass tags</Button>}
          <Button
            variant="outlined"
            disabled={downloading}
            startIcon={downloading ? <CircularProgress size={18} color="inherit" /> : <IconDownload size={18} />}
            onClick={async () => {
              setError('');
              setDownloading(true);
              try { await apiService.downloadGatepassPdf(ob.id, ob.gatepass_number); } catch (e) { setError(e.message); } finally { setDownloading(false); }
            }}
          >
            {downloading ? 'Downloading…' : 'Download gatepass'}
          </Button>
          </Stack>
        )}
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setNotice('')}>{notice}</Alert>}

      {/* Delivery date: operations simply choose it */}
      {(canUpdate || ob.confirmed_delivery_date) && (
        <Paper variant="outlined" sx={{ p: 2.5, mb: 2.5, borderRadius: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
            <Typography variant="subtitle2" fontWeight={800}>Delivery date</Typography>
            {ob.confirmed_delivery_date && <Chip size="small" color="success" label={`Set for ${String(ob.confirmed_delivery_date).slice(0, 10)}`} sx={{ fontWeight: 700 }} />}
          </Stack>
          {canUpdate ? (
            <>
              <Typography variant="body2" color="text.secondary" mb={1.5}>Choose the day this goes out to the customer. It is saved straight away.</Typography>
              <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="flex-start" useFlexGap>
                <TextField size="small" type="date" label="Delivery date" value={reqDate} onChange={(e) => setReqDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                <TextField size="small" label="Note (optional)" value={reqNote} onChange={(e) => setReqNote(e.target.value)} sx={{ minWidth: 320 }} />
                <Button variant="contained" disabled={!reqDate || busy} onClick={() => run(() => apiService.setOutboundDeliveryDate(id, { date: reqDate, notes: reqNote }))}>Save date</Button>
              </Stack>
            </>
          ) : (ob.delivery_notes && <Typography variant="body2" color="text.secondary">{ob.delivery_notes}</Typography>)}
        </Paper>
      )}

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
            <Box sx={{ position: 'relative' }}>
            <Autocomplete
              fullWidth sx={{ mb: 2 }} disabled={!editable} options={partyOptions} value={partyValue}
              getOptionLabel={(o) => o?.company_name || ''} isOptionEqualToValue={(a, b) => a.id === b.id}
              onChange={(_, v) => (isSale ? setCompany(v) : setSupplier(v))}
              renderInput={(p) => <TextField {...p} label={isSale ? 'Client' : 'Vendor'} required helperText={isSale ? 'The client the goods are sold to' : 'The vendor the goods are handed to'} />}
            />
            {isSale && editable && (
              <Box sx={{ position: 'absolute', top: -8, right: 12, bgcolor: 'background.paper', px: 1, zIndex: 1 }}>
                <Button size="small" onClick={() => setAddClientOpen(true)} sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 500, minWidth: 'auto', px: 0.5, py: 0, '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' } }}>+ Add New</Button>
              </Box>
            )}
            </Box>
          )}
          <AddCompanyDialog open={addClientOpen} onClose={() => setAddClientOpen(false)} subtitle="Create a client and select it for this outbound" onCreated={(c) => { setCompanies((prev) => [...prev, c]); setCompany(c); setAddClientOpen(false); }} />

          <Grid container spacing={2} mb={2}>
            <Grid size={{ xs: 12, sm: 6 }}><VehicleNoField value={vehicleNo} vehicleId={vehicleId} required={Boolean(type)} onChange={(x) => { setVehicleNo(x.vehicleNo); setVehicleId(x.vehicleId); }} disabled={!canUpdate} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Person in charge" required={Boolean(type)} value={personInCharge} onChange={(e) => setPersonInCharge(e.target.value)} disabled={!canUpdate} /></Grid>
          </Grid>

          <Typography variant="caption" color="text.secondary" fontWeight={700}>MATERIAL FROM THE WAREHOUSE</Typography>
          <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ mb: 1 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Batch</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>GRN</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Deal / Client</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Item</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 160 }}>Quantity</TableCell>
                {showValue && <TableCell sx={{ fontWeight: 700, width: 170 }} align="right">{isFoc ? 'Value of Material (VoM) / unit' : 'Price / unit'} ({ob?.currency || 'AED'})</TableCell>}
                {showValue && <TableCell sx={{ fontWeight: 700, width: 120 }} align="right">Total ({ob?.currency || 'AED'})</TableCell>}
                {editable && <TableCell sx={{ width: 48 }} />}
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.map((l, i) => (
                <TableRow key={l.assetId ? `a${l.assetId}` : (l.batchId || i)}>
                  <TableCell>
                    {l.batchId ? (
                      <Link component="button" variant="body2" fontWeight={700} underline="hover" sx={{ fontFamily: 'monospace' }} onClick={() => navigate(`/erp/warehouse/batch/${l.batchId}`)}>{l.batchCode || `#${l.batchId}`}</Link>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    {l.grn ? (
                      <>
                        <Link component="button" variant="body2" fontWeight={700} underline="hover" onClick={() => navigate(`/erp/grn/view/${l.grn.id}`)}>{l.grn.grn_number}</Link>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {l.grn.disposed_without_facility ? 'Not brought to a facility' : (l.grn.storageFacility?.name || 'Facility not set')}
                          {l.grn.work_order_id && <> · <Link component="button" variant="caption" underline="hover" onClick={() => navigate(`/erp/work-orders/view/${l.grn.work_order_id}`)}>WO #{l.grn.work_order_id}</Link></>}
                        </Typography>
                      </>
                    ) : '—'}
                  </TableCell>
                  <TableCell>
                    {l.deal && <Link component="button" variant="body2" fontWeight={700} underline="hover" onClick={() => navigate(`/erp/deals/view/${l.deal.id}`)}>{l.deal.deal_number}</Link>}
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ maxWidth: 200 }}>{l.client || (l.deal ? '' : '—')}</Typography>
                  </TableCell>
                  <TableCell>{l.itemName}</TableCell>
                  <TableCell>
                    {editable ? (
                      l.assetId ? '1 unit' : <TextField size="small" type="number" inputProps={{ min: 0, step: 'any' }} value={l.quantity} onChange={(e) => setLine(i, 'quantity', e.target.value)} InputProps={{ endAdornment: <Typography variant="caption" color="text.secondary">{l.unitOfMeasure}</Typography> }} />
                    ) : `${l.quantity} ${l.unitOfMeasure}`}
                  </TableCell>
                  {showValue && <TableCell align="right"><TextField size="small" type="number" inputProps={{ min: 0, step: 'any' }} value={l.unitValue} onChange={(e) => setLine(i, 'unitValue', e.target.value)} disabled={!editable} /></TableCell>}
                  {showValue && <TableCell align="right">{fmt((parseFloat(l.quantity) || 0) * (parseFloat(l.unitValue) || 0))}</TableCell>}
                  {editable && <TableCell><IconButton size="small" aria-label="Remove line" onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))}><IconTrash size={16} /></IconButton></TableCell>}
                </TableRow>
              ))}
              {showValue && lines.length > 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="right" sx={{ fontWeight: 800 }}>Total value ({ob?.currency || 'AED'})</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 800 }}>{fmt(total)}</TableCell>
                  {editable && <TableCell />}
                </TableRow>
              )}
            </TableBody>
          </Table>
          </Box>
          {editable && !picking && <Button size="small" startIcon={<IconPlus size={16} />} onClick={() => setPicking(true)}>Add material</Button>}
          {editable && picking && (
            <Box sx={{ mt: 1 }}>
              <BatchPicker selected={picked} onChange={setPicked} excludeOutboundId={ob.id} saleType={isSale} />
              {(!type || isSale) && <AssetPicker selected={pickedAssets} onChange={setPickedAssets} excludeOutboundId={ob.id} existingIds={lines.filter((l) => l.assetId).map((l) => l.assetId)} />}
              <Stack direction="row" spacing={1} mt={1}>
                <Button size="small" variant="contained" disabled={!Object.keys(picked).length && !Object.keys(pickedAssets).length} onClick={addPicked}>Add selected</Button>
                <Button size="small" onClick={() => { setPicking(false); setPicked({}); setPickedAssets({}); }}>Cancel</Button>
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
      <GatepassTagsDialog
        open={tagsOpen}
        outbound={ob}
        onClose={() => setTagsOpen(false)}
        onSaved={(next) => { hydrate(next); setTagsOpen(false); setNotice('Gatepass tags saved.'); }}
      />
    </PageContainer>
  );
};

export default OutboundView;
