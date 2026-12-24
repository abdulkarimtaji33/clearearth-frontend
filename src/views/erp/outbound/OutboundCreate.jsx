import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Button, Stack, Paper, Alert, CircularProgress, Grid, TextField, Autocomplete, ToggleButton,
  ToggleButtonGroup, Table, TableBody, TableCell, TableHead, TableRow, IconButton,
} from '@mui/material';
import { IconArrowLeft, IconDeviceFloppy, IconTruckDelivery } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import apiService from '../../../services/api';
import { VehicleNoField } from '../fleet/VehiclePicker';
import BatchPicker from './BatchPicker';
import AssetPicker from './AssetPicker';
import AddCompanyDialog from '../../../components/erp/AddCompanyDialog';

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const Section = ({ title, hint, children }) => (
  <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden', mb: 2.5 }}>
    <Box sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
      <Typography variant="subtitle2" fontWeight={800}>{title}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Box>
    <Box sx={{ p: 2.5 }}>{children}</Box>
  </Paper>
);

const OutboundCreate = () => {
  const navigate = useNavigate();
  const [selected, setSelected] = useState({});
  const [prices, setPrices] = useState({});
  const [assets, setAssets] = useState({});
  const [type, setType] = useState('');
  const [company, setCompany] = useState(null);
  const [supplier, setSupplier] = useState(null);
  const [vehicleNo, setVehicleNo] = useState('');
  const [vehicleId, setVehicleId] = useState(null);
  const [personInCharge, setPersonInCharge] = useState('');
  const [description, setDescription] = useState('');
  const [companies, setCompanies] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiService.getOutboundParties().then((r) => {
      setCompanies(r.data?.companies || []);
      setSuppliers(r.data?.suppliers || []);
    }).catch(() => {});
  }, []);

  const lines = Object.values(selected);
  const isSale = type === 'sale';
  const assetLines = type && !isSale ? [] : Object.values(assets);
  const showPrice = isSale || lines.some((l) => l.batch.deal_type === 'free_of_charge');
  const total = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(prices[l.batch.id]) || 0), 0) + assetLines.reduce((s, a) => s + (Number(a.price) || 0), 0);

  const save = async () => {
    setError('');
    if (!lines.length && !assetLines.length) { setError('Pick at least one batch or asset from the warehouse'); return; }
    try {
      setSaving(true);
      const res = await apiService.createOutbound({
        outboundType: type || null,
        companyId: isSale ? company?.id || null : null,
        supplierId: type && !isSale ? supplier?.id || null : null,
        vehicleNo, vehicleId, personInCharge, description,
        lines: [
          ...lines.map((l) => ({ batchId: l.batch.id, quantity: Number(l.quantity), unitValue: prices[l.batch.id] === undefined || prices[l.batch.id] === '' ? null : Number(prices[l.batch.id]) })),
          ...assetLines.map((a) => ({ assetId: a.asset.id, unitValue: a.price === '' ? null : Number(a.price) })),
        ],
      });
      if (res.success) navigate(`/erp/outbound/view/${res.data.id}`);
      else setError(res.message || 'Could not save');
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  return (
    <PageContainer title="New outbound" description="New outbound entry">
      <Stack direction="row" alignItems="center" spacing={1.5} mb={2.5}>
        <IconButton onClick={() => navigate('/erp/outbound')} aria-label="Back"><IconArrowLeft size={20} /></IconButton>
        <IconTruckDelivery size={26} />
        <Box>
          <Typography variant="h4" fontWeight={800}>New outbound</Typography>
          <Typography variant="body2" color="text.secondary">Pick the material that is leaving, then say where it goes.</Typography>
        </Box>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError('')}>{error}</Alert>}

      <Section title="1. Material leaving" hint="Choose item batches or split groups from the warehouse and how much of each.">
        <BatchPicker selected={selected} onChange={setSelected} saleType={isSale} />
        {(!type || isSale) && <AssetPicker selected={assets} onChange={setAssets} />}
      </Section>

      <Section title="2. Where it goes" hint="Choose a type to issue the gatepass now, or leave it empty to save a draft.">
        <ToggleButtonGroup exclusive size="small" color="primary" value={type || null} onChange={(_, v) => setType(v || '')} sx={{ mb: 2 }}>
          <ToggleButton value="sale" sx={{ px: 2.5 }}>Sale</ToggleButton>
          <ToggleButton value="disposed" sx={{ px: 2.5 }}>Disposed</ToggleButton>
          <ToggleButton value="free_service" sx={{ px: 2.5 }}>Free service</ToggleButton>
        </ToggleButtonGroup>
        {type && (
          <Box sx={{ position: 'relative' }}>
          <Autocomplete
            fullWidth sx={{ mb: 2 }} options={isSale ? companies : suppliers} value={isSale ? company : supplier}
            getOptionLabel={(o) => o?.company_name || ''} isOptionEqualToValue={(a, b) => a.id === b.id}
            onChange={(_, v) => (isSale ? setCompany(v) : setSupplier(v))}
            renderInput={(p) => <TextField {...p} label={isSale ? 'Client' : 'Vendor'} required />}
          />
          {isSale && (
            <Box sx={{ position: 'absolute', top: -8, right: 12, bgcolor: 'background.paper', px: 1, zIndex: 1 }}>
              <Button size="small" onClick={() => setAddClientOpen(true)} sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 500, minWidth: 'auto', px: 0.5, py: 0, '&:hover': { backgroundColor: 'transparent', textDecoration: 'underline' } }}>+ Add New</Button>
            </Box>
          )}
          </Box>
        )}
        <AddCompanyDialog open={addClientOpen} onClose={() => setAddClientOpen(false)} subtitle="Create a client and select it for this outbound" onCreated={(c) => { setCompanies((prev) => [...prev, c]); setCompany(c); setAddClientOpen(false); }} />
        <Grid container spacing={2} mb={2}>
          <Grid size={{ xs: 12, sm: 6 }}><VehicleNoField value={vehicleNo} vehicleId={vehicleId} required={Boolean(type)} onChange={(x) => { setVehicleNo(x.vehicleNo); setVehicleId(x.vehicleId); }} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Person in charge" required={Boolean(type)} value={personInCharge} onChange={(e) => setPersonInCharge(e.target.value)} /></Grid>
        </Grid>
        <TextField fullWidth multiline rows={2} label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
      </Section>

      {(lines.length > 0 || assetLines.length > 0) && (
        <Section title="3. Summary">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Batch</TableCell><TableCell>Item</TableCell><TableCell align="right">Quantity</TableCell>
                {showPrice && <TableCell align="right" sx={{ width: 160 }}>Price / unit</TableCell>}
                {showPrice && <TableCell align="right">Total</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {lines.map((l) => (
                <TableRow key={l.batch.id}>
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{l.batch.batch_code}</TableCell>
                  <TableCell>{l.batch.item_name}</TableCell>
                  <TableCell align="right">{l.quantity} {l.batch.unit_of_measure}</TableCell>
                  {showPrice && <TableCell><TextField size="small" type="number" fullWidth value={prices[l.batch.id] ?? ''} onChange={(e) => setPrices((p) => ({ ...p, [l.batch.id]: e.target.value }))} inputProps={{ min: 0, step: 'any' }} /></TableCell>}
                  {showPrice && <TableCell align="right">{fmt((Number(l.quantity) || 0) * (Number(prices[l.batch.id]) || 0))}</TableCell>}
                </TableRow>
              ))}
              {assetLines.map((a) => (
                <TableRow key={`a${a.asset.id}`}>
                  <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{a.asset.asset_code}</TableCell>
                  <TableCell>{[a.asset.item_name, a.asset.make, a.asset.model].filter(Boolean).join(' ')}{a.asset.serial_number ? ` · SN ${a.asset.serial_number}` : ''}</TableCell>
                  <TableCell align="right">1 unit</TableCell>
                  {showPrice && <TableCell align="right">{fmt(Number(a.price) || 0)}</TableCell>}
                  {showPrice && <TableCell align="right">{fmt(Number(a.price) || 0)}</TableCell>}
                </TableRow>
              ))}
              {showPrice && (
                <TableRow><TableCell colSpan={4} align="right" sx={{ fontWeight: 800 }}>Total value</TableCell><TableCell align="right" sx={{ fontWeight: 800 }}>{fmt(total)}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
          {type && (
            <Alert severity="info" sx={{ mt: 2, borderRadius: 2 }}>
              Creating the gatepass marks this material as {isSale ? 'Sold' : 'Disposed'} in the warehouse. It cannot be changed afterwards.
            </Alert>
          )}
        </Section>
      )}

      <Stack direction="row" justifyContent="flex-end" spacing={1.5} mb={3}>
        <Button onClick={() => navigate('/erp/outbound')}>Cancel</Button>
        <Button variant="contained" size="large" disabled={saving || (!lines.length && !assetLines.length)} onClick={save}
          startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <IconDeviceFloppy size={18} />}>
          {type ? 'Create gatepass' : 'Save draft'}
        </Button>
      </Stack>
    </PageContainer>
  );
};

export default OutboundCreate;
